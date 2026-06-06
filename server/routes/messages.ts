// QuestMix — Messages, Groups & Chat routers.
//
// Three Express routers mounted under /api by routes/index.ts:
//   - messagesRouter -> /api/messages
//       GET  /:groupId  -> Message[] for a group
//       POST /          -> insert a message; when body.aiAssist is set, also
//                          run the group AI coordinator (chatReply) over the
//                          group's history and persist + return an assistant reply.
//   - groupsRouter    -> /api/groups
//       GET  /          -> Group[] (optionally scoped to ?userId)
//   - chatRouter      -> /api/chat
//       POST /          -> ChatResponse (raw group AI coordinator reply)
//
// Every handler is wrapped in try/catch and returns res.status(500).json({ error })
// on failure. The AI assistant degrades gracefully inside chatReply (source 'ai'
// when the live provider succeeds, 'mock' otherwise) so this works with no key.

import express, { type Request, type Response, type Router } from "express";
import type {
  ChatMessageDTO,
  ChatRequest,
  ChatResponse,
  SendMessageRequest,
  SendMessageResponse,
} from "@shared/schema";
import { listMessages, insertMessage, listGroups } from "../db";
import { chatReply } from "../ai/chat";

// ===========================================================================
// messagesRouter -> /api/messages
// ===========================================================================
export const messagesRouter: Router = express.Router();

// GET /api/messages/:groupId -> Message[]
messagesRouter.get("/:groupId", (req: Request, res: Response) => {
  try {
    const messages = listMessages(req.params.groupId);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/messages -> SendMessageResponse
// Persists the inbound message; if aiAssist is requested, runs the group AI
// coordinator over the prior conversation and persists an assistant reply.
messagesRouter.post("/", async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as SendMessageRequest;
    const senderId = body.senderId;
    const groupId = body.groupId;
    const content = (body.content ?? "").toString();

    if (!senderId) {
      return res.status(400).json({ error: "senderId is required" });
    }
    if (!content.trim()) {
      return res.status(400).json({ error: "content is required" });
    }

    const message = insertMessage({
      senderId,
      groupId: groupId ?? null,
      recipientId: body.recipientId ?? null,
      content,
    });

    const out: SendMessageResponse = { message };

    if (body.aiAssist) {
      // Build conversation history from the group's existing messages. The
      // assistant ('assistant' senderId) maps to role 'assistant'; everyone
      // else maps to role 'user'.
      let history: ChatMessageDTO[] = [];
      if (groupId) {
        history = listMessages(groupId).map((m) => ({
          role: m.senderId === "assistant" ? "assistant" : "user",
          content: m.content,
        }));
        // Drop the message we just inserted so it isn't duplicated against the
        // `content` we pass separately to chatReply.
        history = history.slice(0, -1);
      }

      const reply: ChatResponse = await chatReply({ content, history });

      const aiReply = insertMessage({
        senderId: "assistant",
        groupId: groupId ?? null,
        recipientId: null,
        content: reply.reply,
      });

      out.aiReply = aiReply;
    }

    res.json(out);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ===========================================================================
// groupsRouter -> /api/groups
// ===========================================================================
export const groupsRouter: Router = express.Router();

// GET /api/groups?userId -> Group[]
groupsRouter.get("/", (req: Request, res: Response) => {
  try {
    const userId = typeof req.query.userId === "string" ? req.query.userId : undefined;
    const groups = listGroups(userId);
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ===========================================================================
// chatRouter -> /api/chat
// ===========================================================================
export const chatRouter: Router = express.Router();

// POST /api/chat -> ChatResponse
chatRouter.post("/", async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as ChatRequest;
    const content = (body.content ?? "").toString();
    const history = Array.isArray(body.history) ? body.history : undefined;

    const reply: ChatResponse = await chatReply({ content, history });
    res.json(reply);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
