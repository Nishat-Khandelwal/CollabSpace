import React, { useEffect, useRef, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import socket, { API_BASE } from "./socket";
import {
  Pencil, Eraser, Square, Circle as CircleIcon, Triangle, Star,
  MessageSquare, Send, X, Share2, ArrowLeft, MousePointer2, Mail, Copy, Type, Sparkles, Undo2, Redo2, StickyNote, GitBranch, Moon, Sun, CheckCircle2, PenTool, Wand2
} from "lucide-react";
import { useStudioTheme, getInitials } from "./lib/theme";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { UmlPanel, UmlClassModal, renderUmlItem, UML_DEFAULTS } from "./umlHelpers";
import { format } from "date-fns";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const paragraphs = text.split('\n');
  let currentY = y;

  paragraphs.forEach((paragraph) => {
    const words = paragraph.split(' ');
    let line = '';

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;
      if (testWidth > maxWidth && n > 0) {
        ctx.fillText(line, x, currentY);
        line = words[n] + ' ';
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  });
}

const IDLE_TIMEOUT_MS = 60000;

export default function Whiteboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const roomId = searchParams.get("room") || "default";

  const username = localStorage.getItem("collab_username");

  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const messagesEndRef = useRef(null);
  const idleTimerRef = useRef(null);
  const historyRef = useRef([]);
  const redoStackRef = useRef([]);
  const currentPathRef = useRef(null);
  const remotePathsRef = useRef({});

  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiMessages, setAiMessages] = useState([
    { role: "ai", text: "Hi! I am your AI assistant. Ask me to change colours of shapes! (eg. 'change circle to red')" }
  ]);
  const aiMessagesEndRef = useRef(null);

  useEffect(() => {
    if (isAiOpen && aiMessagesEndRef.current) {
      aiMessagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [aiMessages, isAiOpen]);

  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#0037B0"); // Precision Cobalt default
  const [size, setSize] = useState(3);
  const [tool, setTool] = useState("brush");
  const [shape, setShape] = useState(null);
  const [startPos, setStartPos] = useState(null);
  const [currPos, setCurrPos] = useState(null); // Added for shape preview
  const [activeTextBox, setActiveTextBox] = useState(null); // Added for Text overlay
  const [toastMessage, setToastMessage] = useState("");
  const [draggingItem, setDraggingItem] = useState(null);
  const [dragOffset, setDragOffset] = useState({x: 0, y: 0});

  const [isUmlPanelOpen, setIsUmlPanelOpen] = useState(false);
  const [isShapesOpen, setIsShapesOpen] = useState(false);
  const { isDark, toggleTheme } = useStudioTheme();
  const [umlMode, setUmlMode] = useState(null);
  const [umlConfig, setUmlConfig] = useState(null);
  const [umlActiveTab, setUmlActiveTab] = useState("class");
  const [umlClassModal, setUmlClassModal] = useState(null);

  const [roomUsers, setRoomUsers] = useState([]);
  const [cursors, setCursors] = useState({});

  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerOpenRef = useRef(false);
  const [activeTab, setActiveTab] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [shareLoading, setShareLoading] = useState(false);

  const boardStorageKey = `collab_board_history_${roomId}`;

  const saveBoardHistory = useCallback(() => {
    try {
      localStorage.setItem(boardStorageKey, JSON.stringify(historyRef.current));
    } catch (err) {
      console.warn("Could not save board history locally:", err);
    }
  }, [boardStorageKey]);

  const loadBoardHistory = useCallback(() => {
    try {
      const saved = localStorage.getItem(boardStorageKey);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [boardStorageKey]);

  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    if (!username) {
      navigate(`/?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }

    const saved = localStorage.getItem("recent_boards");
    const parsed = saved ? JSON.parse(saved) : [];
    if (!parsed.find(b => b.id === roomId)) {
      const newBoard = { id: roomId, name: "Shared Project", updatedAt: Date.now() };
      localStorage.setItem("recent_boards", JSON.stringify([newBoard, ...parsed]));
    }

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      const ctx = canvas.getContext("2d");
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctxRef.current = ctx;

      if (historyRef.current.length > 0) {
        redrawHistory(false);
      }
    };

    // Load saved board history immediately so solo rooms persist across navigation
    historyRef.current = loadBoardHistory();
    redoStackRef.current = [];
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    socket.connect();
    socket.emit("joinRoom", { roomId, username });
    socket.emit("requestSync");

    socket.on("provideSync", (targetId) => {
      if (historyRef.current.length > 0) {
        socket.emit("deliverSync", { targetId, history: historyRef.current });
      }
    });

    socket.on("initBoard", (history) => {
      if (Array.isArray(history) && history.length > 0) {
        historyRef.current = history;
        redoStackRef.current = [];
        saveBoardHistory();
        redrawHistory(false);
      }
    });

    socket.on("beginPath", ({ id, x, y, color, size, tool }) => {
      const newPath = { type: "path", tool, color, size, points: [{ x, y }], id };
      remotePathsRef.current[id] = newPath;
      historyRef.current.push(newPath);

      const ctx = ctxRef.current;
      if (!ctx) return;

      ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
    });

    socket.on("draw", ({ id, x, y }) => {
      if (id && remotePathsRef.current[id]) {
        remotePathsRef.current[id].points.push({ x, y });
      }
      const ctx = ctxRef.current;
      if (!ctx) return;
      ctx.lineTo(x, y);
      ctx.stroke();
    });

    socket.on("drawShape", (data) => {
      historyRef.current.push({ type: "shape", ...data });
      const { shape, startPos, w, h, color, size, tool } = data;
      const ctx = ctxRef.current;
      if (!ctx) return;

      ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
      ctx.strokeStyle = color;
      ctx.lineWidth = size;

      if (shape === "rectangle") ctx.strokeRect(startPos.x, startPos.y, w, h);
      if (shape === "circle") {
        ctx.beginPath();
        ctx.ellipse(startPos.x + w / 2, startPos.y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
      if (shape === "triangle") {
        ctx.beginPath();
        ctx.moveTo(startPos.x + w / 2, startPos.y);
        ctx.lineTo(startPos.x, startPos.y + h);
        ctx.lineTo(startPos.x + w, startPos.y + h);
        ctx.closePath();
        ctx.stroke();
      }
      if (shape === "star") drawStar(ctx, startPos.x + w / 2, startPos.y + h / 2, 5, Math.abs(w / 2), Math.abs(w / 4));
    });

    socket.on("drawText", (data) => {
      historyRef.current.push({ type: "text", ...data });
      const { text, x, y, w, h, maxWidth, lineHeight, color, bg, isSticky, fontSize } = data;
      const ctx = ctxRef.current;
      if (!ctx) return;
      
      if (isSticky) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.15)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = bg || "#fef08a";
        ctx.fillRect(x - 4, y - 4, w || (maxWidth + 8), h || Math.max(150, lineHeight * 3));
        ctx.restore();
      }
      
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = color;
      ctx.font = `${fontSize}px sans-serif`;
      ctx.textBaseline = "top";
      wrapText(ctx, text, x, y, maxWidth, lineHeight);
    });

    socket.on("drawUml", (data) => {
      historyRef.current.push({ type: "uml", ...data });
      const ctx = ctxRef.current;
      if (ctx) renderUmlItem(ctx, { type: "uml", ...data });
    });

    socket.on("clearBoard", () => {
      historyRef.current = [];
      remotePathsRef.current = {};
      saveBoardHistory();
      const canvas = canvasRef.current;
      const ctx = ctxRef.current;
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    });

    socket.on("roomUsersUpdate", (usersList) => {
      setRoomUsers(usersList);
    });

    socket.on("userStatusChange", ({ id, status }) => {
      setRoomUsers(prev => prev.map(u => u.id === id ? { ...u, status } : u));
    });

    socket.on("cursorMove", ({ id, username, x, y }) => {
      setCursors(prev => ({ ...prev, [id]: { username, x, y, lastUpdate: Date.now() } }));
    });

    socket.on("userLeft", ({ id }) => {
      setCursors(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    });

    socket.on("chatMessage", (msg) => {
      setMessages(prev => [...prev, msg]);
      if (!drawerOpenRef.current) {
        setUnreadCount(prev => prev + 1);
      }
    });

    socket.on("aiResponse", (data) => {
      const { message, actions } = data;
      setAiMessages(prev => [...prev, { role: "ai", text: message }]);
      
      let changed = false;
      if (actions && actions.length > 0) {
        actions.forEach(act => {
          if (act.action === "delete" && act.id) {
            const initialLen = historyRef.current.length;
            historyRef.current = historyRef.current.filter(i => i.id !== act.id);
            if (initialLen !== historyRef.current.length) changed = true;
          } else if (act.action === "update" && act.id && act.changes) {
            const idx = historyRef.current.findIndex(i => i.id === act.id);
            if (idx !== -1) {
              historyRef.current[idx] = { ...historyRef.current[idx], ...act.changes };
              changed = true;
            }
          } else if (act.action === "drawShape" && act.item) {
             historyRef.current.push(act.item);
             changed = true;
          } else if (act.action === "drawText" && act.item) {
             historyRef.current.push(act.item);
             changed = true;
          } else if (act.action === "drawUml" && act.item) {
             historyRef.current.push(act.item);
             changed = true;
          } else if (act.action === "clear") {
             historyRef.current = [];
             changed = true;
          }
        });
      }

      if (changed) {
        redrawHistory();
      }
    });

    socket.on("aiShapeCorrection", (data) => {
      const { originalId, shape, startPos, w, h, color, size } = data;
      historyRef.current = historyRef.current.filter(item => item.id !== originalId);
      
      const newShape = {
        type: "shape",
        shape: shape,
        startPos, w, h, color, size,
        tool: "brush",
        id: crypto.randomUUID()
      };
      historyRef.current.push(newShape);
      redrawHistory();
      setToastMessage(`AI auto-corrected to ${shape}!`);
      setTimeout(() => setToastMessage(""), 3000);
      
      // Sync the deletion and new shape with network peers
      socket.emit("askAi", { prompt: "quietly sync", history: historyRef.current }); // Simple trick to not need new network events, wait no, let's just emit explicitly.
      socket.emit("drawShape", { shape, startPos, w, h, color, size, tool: "brush", id: newShape.id });
    });

    return () => {
      saveBoardHistory();
      window.removeEventListener("resize", resizeCanvas);
      socket.off("provideSync");
      socket.off("initBoard");
      socket.off("beginPath");
      socket.off("draw");
      socket.off("drawShape");
      socket.off("drawText");
      socket.off("drawUml");
      socket.off("clearBoard");
      socket.off("roomUsersUpdate");
      socket.off("userStatusChange");
      socket.off("cursorMove");
      socket.off("userLeft");
      socket.off("chatMessage");
      socket.off("aiResponse");
      socket.off("aiShapeCorrection");
      socket.disconnect();
    };
  }, [roomId, username, navigate, location.pathname, location.search, loadBoardHistory, saveBoardHistory]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setCursors(prev => {
        let changed = false;
        const next = { ...prev };
        for (const [id, cursor] of Object.entries(next)) {
          if (now - cursor.lastUpdate > 5000) {
            delete next[id];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    socket.emit("statusUpdate", "active");

    idleTimerRef.current = setTimeout(() => {
      socket.emit("statusUpdate", "idle");
    }, IDLE_TIMEOUT_MS);
  }, []);

  useEffect(() => {
    resetIdleTimer();
    return () => { if (idleTimerRef.current) clearTimeout(idleTimerRef.current); };
  }, [resetIdleTimer]);

  useEffect(() => {
    if (tool !== "uml") {
      setIsUmlPanelOpen(false);
      setUmlMode(null);
      setUmlConfig(null);
    }
  }, [tool]);

  useEffect(() => {
    if (drawerOpen && activeTab === "chat" && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, drawerOpen, activeTab]);

  useEffect(() => {
    if (drawerOpen && activeTab === "chat") {
      setUnreadCount(0);
    }
  }, [drawerOpen, activeTab]);

  const undo = () => {
    if (historyRef.current.length === 0) return;
    const item = historyRef.current.pop();
    redoStackRef.current.push(item);
    redrawHistory();
  };

  const redo = () => {
    if (redoStackRef.current.length === 0) return;
    const item = redoStackRef.current.pop();
    historyRef.current.push(item);
    redrawHistory();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        } else if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleMouseMove = (e) => {
    resetIdleTimer();
    const { clientX, clientY } = e;

    if (Math.random() > 0.5) socket.emit("cursorMove", { x: clientX, y: clientY });

    if (!drawing) return;

    if (tool === "select" && draggingItem) {
        if (draggingItem.type === "text") {
            draggingItem.x = clientX - dragOffset.x;
            draggingItem.y = clientY - dragOffset.y;
        } else if (draggingItem.type === "shape") {
            draggingItem.startPos.x = clientX - dragOffset.x;
            draggingItem.startPos.y = clientY - dragOffset.y;
        } else if (draggingItem.type === "path") {
            const dx = clientX - dragOffset.x - draggingItem.originalPoints[0].x;
            const dy = clientY - dragOffset.y - draggingItem.originalPoints[0].y;
            draggingItem.points = draggingItem.originalPoints.map(p => ({ x: p.x + dx, y: p.y + dy }));
        } else if (draggingItem.type === "uml") {
            draggingItem.x = clientX - dragOffset.x;
            draggingItem.y = clientY - dragOffset.y;
        }
        
        const canvas = canvasRef.current;
        const ctx = ctxRef.current;
        if (!ctx || !canvas) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        historyRef.current.forEach(i => renderItem(i));
        return;
    }

    // Live Shape Preview Support
    if ((tool === "shape" && shape) || tool === "text") {
      setCurrPos({ x: clientX, y: clientY });
      return;
    }

    const ctx = ctxRef.current;
    if (!ctx) return;

    ctx.lineTo(clientX, clientY);
    ctx.stroke();

    if (currentPathRef.current && (tool === "brush" || tool === "eraser")) {
      currentPathRef.current.points.push({ x: clientX, y: clientY });
      socket.emit("draw", { id: currentPathRef.current.id, x: clientX, y: clientY });
    } else {
      socket.emit("draw", { x: clientX, y: clientY });
    }
  };

  const startDrawing = (e) => {
    const { clientX, clientY } = e;
    const ctx = ctxRef.current;
    if (!ctx) return;

    if (activeTextBox) {
      finalizeText();
      if (tool === "text") return;
    }

    if (tool === "uml") {
      if (umlMode) {
        const defaults = UML_DEFAULTS[umlMode] || { w: 160, h: 80 };
        const umlItem = {
          type: "uml",
          umlType: umlMode,
          x: clientX - defaults.w / 2,
          y: clientY - defaults.h / 2,
          w: defaults.w,
          h: defaults.h,
          color: color,
          name: umlConfig?.name || umlMode.charAt(0).toUpperCase() + umlMode.slice(1).replace(/_/g, " "),
          text: umlConfig?.text || "",
          attributes: umlConfig?.attributes || [],
          methods: umlConfig?.methods || [],
          id: crypto.randomUUID(),
        };
        if (umlMode === "class") {
          const titleH = 32;
          const attrH = Math.max(28, umlItem.attributes.length * 20 + 10);
          const methodH = Math.max(28, umlItem.methods.length * 20 + 10);
          umlItem.h = titleH + attrH + methodH;
        }
        historyRef.current.push(umlItem);
        redoStackRef.current = [];
        saveBoardHistory();
        renderItem(umlItem);
        socket.emit("drawUml", umlItem);
        if (umlMode === "class") {
          setUmlMode(null);
          setUmlConfig(null);
        }
      }
      return;
    }

    if (tool === "sticky") {
      setActiveTextBox({ x: clientX - 75, y: clientY - 75, w: 150, h: 150, text: "", color: "#000000", bg: "#fef08a", fontSize: 16, isSticky: true });
      setCurrPos(null);
      setDrawing(false);
      return;
    }

    if (tool === "select") {
       for (let i = historyRef.current.length - 1; i >= 0; i--) {
          const item = historyRef.current[i];
          if (item.type === "text") {
             if (clientX >= item.x && clientX <= item.x + item.maxWidth &&
                 clientY >= item.y && clientY <= item.y + (item.lineHeight * 2)) {
                 setDraggingItem(item);
                 setDragOffset({ x: clientX - item.x, y: clientY - item.y });
                 setDrawing(true);
                 return;
             }
          } else if (item.type === "shape") {
             const minX = Math.min(item.startPos.x, item.startPos.x + item.w);
             const maxX = Math.max(item.startPos.x, item.startPos.x + item.w);
             const minY = Math.min(item.startPos.y, item.startPos.y + item.h);
             const maxY = Math.max(item.startPos.y, item.startPos.y + item.h);
             if (clientX >= minX && clientX <= maxX && clientY >= minY && clientY <= maxY) {
                 setDraggingItem(item);
                 setDragOffset({ x: clientX - item.startPos.x, y: clientY - item.startPos.y });
                 setDrawing(true);
                 return;
             }
           } else if (item.type === "uml") {
              if (clientX >= item.x && clientX <= item.x + item.w &&
                  clientY >= item.y && clientY <= item.y + item.h) {
                  setDraggingItem(item);
                  setDragOffset({ x: clientX - item.x, y: clientY - item.y });
                  setDrawing(true);
                  return;
              }
           } else if (item.type === "path" && item.points.length > 0) {
             let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
             for(let p of item.points) {
                 if(p.x < minX) minX = p.x;
                 if(p.x > maxX) maxX = p.x;
                 if(p.y < minY) minY = p.y;
                 if(p.y > maxY) maxY = p.y;
             }
             if (clientX >= minX && clientX <= maxX && clientY >= minY && clientY <= maxY) {
                 setDraggingItem({ ...item, originalPoints: JSON.parse(JSON.stringify(item.points)) });
                 setDragOffset({ x: clientX - item.points[0].x, y: clientY - item.points[0].y });
                 setDrawing(true);
                 return;
             }
          }
       }
       return;
    }

    if ((tool === "shape" && shape) || tool === "text") {
      setStartPos({ x: clientX, y: clientY });
      setCurrPos({ x: clientX, y: clientY });
      setDrawing(true);
      return;
    }

    if (tool === "brush" || tool === "eraser") {
      const pathId = crypto.randomUUID();
      currentPathRef.current = { type: "path", tool, color, size, points: [{ x: clientX, y: clientY }], id: pathId };
      historyRef.current.push(currentPathRef.current);
      redoStackRef.current = [];
      socket.emit("beginPath", { id: pathId, x: clientX, y: clientY, color, size, tool });
    } else {
      socket.emit("beginPath", { x: clientX, y: clientY, color, size, tool });
    }

    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";

    ctx.beginPath();
    ctx.moveTo(clientX, clientY);
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    setDrawing(true);
  };

  const detectShapeFromPoints = (points) => {
    if (!points || points.length <= 20) return null;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let pathLen = 0;
    for (let i = 0; i < points.length; i++) {
      if (points[i].x < minX) minX = points[i].x;
      if (points[i].y < minY) minY = points[i].y;
      if (points[i].x > maxX) maxX = points[i].x;
      if (points[i].y > maxY) maxY = points[i].y;
      if (i > 0) pathLen += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }

    const w = maxX - minX;
    const h = maxY - minY;
    const first = points[0];
    const last = points[points.length - 1];
    const gap = Math.hypot(last.x - first.x, last.y - first.y);
    const diag = Math.hypot(w, h);

    if (!(gap < diag * 0.25 && w > 30 && h > 30)) return null;

    const rectPerimeter = 2 * (w + h);
    const circlePerimeter = Math.PI * Math.sqrt((w * w + h * h) / 2);
    const diffRect = Math.abs(pathLen - rectPerimeter) / rectPerimeter;
    const diffCircle = Math.abs(pathLen - circlePerimeter) / circlePerimeter;

    let cornerTL = 0, cornerTR = 0, cornerBL = 0, cornerBR = 0;
    let leftMost = points[0], rightMost = points[0];
    let topMost = points[0];

    for (const p of points) {
      const nx = (p.x - minX) / w;
      const ny = (p.y - minY) / h;
      if (nx < 0.10 && ny < 0.10) cornerTL = 1;
      if (nx > 0.90 && ny < 0.10) cornerTR = 1;
      if (nx < 0.10 && ny > 0.90) cornerBL = 1;
      if (nx > 0.90 && ny > 0.90) cornerBR = 1;

      if (p.x < leftMost.x) leftMost = p;
      if (p.x > rightMost.x) rightMost = p;
      if (p.y < topMost.y) topMost = p;
    }

    const cornerHits = cornerTL + cornerTR + cornerBL + cornerBR;
    const leftY = (leftMost.y - minY) / h;
    const rightY = (rightMost.y - minY) / h;
    const topX = (topMost.x - minX) / w;

    const step = Math.max(1, Math.floor(points.length / 40));
    const angles = [];
    for (let i = step; i < points.length - step; i += step) {
      const prev = points[i - step];
      const curr = points[i];
      const next = points[i + step];
      const a1 = Math.atan2(curr.y - prev.y, curr.x - prev.x);
      const a2 = Math.atan2(next.y - curr.y, next.x - curr.x);
      let diff = Math.abs(a2 - a1);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      angles.push(diff);
    }

    const avgAngle = angles.length > 0 ? angles.reduce((a, b) => a + b, 0) / angles.length : 0;
    const angularVariance = angles.length > 0 ? angles.reduce((s, a) => s + (a - avgAngle) ** 2, 0) / angles.length : 0;
    const sharpTurns = angles.filter((a) => a > Math.PI / 4).length;

    let recognizedShape = null;
    if (diffCircle < 0.22 && angularVariance < 0.05 && sharpTurns <= 2 && cornerHits <= 1) {
      recognizedShape = "circle";
    } else if (sharpTurns >= 2 && cornerHits <= 2 && cornerTL === 0 && cornerTR === 0 && topX > 0.2 && topX < 0.8 && (cornerBL === 1 || cornerBR === 1 || (leftY >= 0.60 && rightY >= 0.60))) {
      recognizedShape = "triangle";
    } else if (cornerHits <= 2 && sharpTurns >= 4 && topX > 0.3 && topX < 0.7 && leftY >= 0.2 && leftY <= 0.6 && rightY >= 0.2 && rightY <= 0.6) {
      recognizedShape = "star";
    } else if (cornerHits >= 3 || (cornerHits >= 2 && diffRect < 0.25 && angularVariance > 0.04) || (diffRect < 0.20 && sharpTurns >= 3)) {
      recognizedShape = "rectangle";
    }

    if (!recognizedShape) return null;
    return { shape: recognizedShape, startPos: { x: minX, y: minY }, w, h };
  };

  const handleAutoShapeCorrect = () => {
    const lastBrushIndex = [...historyRef.current]
      .map((item, idx) => ({ item, idx }))
      .reverse()
      .find(({ item }) => item.type === "path" && item.tool === "brush")?.idx;

    if (lastBrushIndex === undefined) {
      setToastMessage("Draw a shape first to auto-correct");
      setTimeout(() => setToastMessage(""), 3000);
      return;
    }

    const lastPath = historyRef.current[lastBrushIndex];
    const detected = detectShapeFromPoints(lastPath.points);

    if (!detected) {
      setToastMessage("No recognizable shape detected");
      setTimeout(() => setToastMessage(""), 3000);
      return;
    }

    const newShape = {
      type: "shape",
      shape: detected.shape,
      startPos: detected.startPos,
      w: detected.w,
      h: detected.h,
      color: lastPath.color,
      size: lastPath.size,
      tool: "brush",
      id: crypto.randomUUID(),
    };

    historyRef.current = historyRef.current.filter((item) => item.id !== lastPath.id);
    historyRef.current.push(newShape);
    redrawHistory();
    setToastMessage(`Auto-corrected to ${detected.shape}!`);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const stopDrawing = (e) => {
    if (!drawing) return;

    if (tool === "select" && draggingItem) {
       if (draggingItem.type === "path") {
           const masterItem = historyRef.current.find(i => i.id === draggingItem.id);
           if (masterItem) masterItem.points = draggingItem.points;
       }
       setDraggingItem(null);
       setDrawing(false);
       redrawHistory();
       return;
    }

    if (currentPathRef.current) {
      currentPathRef.current = null;
      saveBoardHistory();
    }

    if ((tool === "text" || tool === "sticky") && startPos) {
      const { clientX, clientY } = e;
      const w = clientX - startPos.x;
      const h = clientY - startPos.y;

      const x = Math.min(startPos.x, clientX);
      const y = Math.min(startPos.y, clientY);
      const absW = Math.max(100, Math.abs(w)); // Min width
      const absH = Math.max(40, Math.abs(h));  // Min height

      setActiveTextBox({ 
          x, y, w: absW, h: absH, text: "", color: color, 
          fontSize: Math.max(14, size * 2), 
          isSticky: tool === "sticky", 
          bg: tool === "sticky" ? "#fef08a" : "transparent" 
      });
      setCurrPos(null);
      setDrawing(false);
      return;
    }

    if (tool === "shape" && shape && startPos) {
      const { clientX, clientY } = e;
      const ctx = ctxRef.current;
      const w = clientX - startPos.x;
      const h = clientY - startPos.y;

      ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
      ctx.strokeStyle = color;
      ctx.lineWidth = size;

      if (shape === "rectangle") ctx.strokeRect(startPos.x, startPos.y, w, h);
      if (shape === "circle") {
        ctx.beginPath();
        ctx.ellipse(startPos.x + w / 2, startPos.y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
      if (shape === "triangle") {
        ctx.beginPath();
        ctx.moveTo(startPos.x + w / 2, startPos.y);
        ctx.lineTo(startPos.x, startPos.y + h);
        ctx.lineTo(startPos.x + w, startPos.y + h);
        ctx.closePath();
        ctx.stroke();
      }
      if (shape === "star") drawStar(ctx, startPos.x + w / 2, startPos.y + h / 2, 5, Math.abs(w / 2), Math.abs(w / 4));

      const shapeData = { shape, startPos, w, h, color, size, tool, id: crypto.randomUUID() };
      historyRef.current.push({ type: "shape", ...shapeData });
      redoStackRef.current = [];
      saveBoardHistory();
      socket.emit("drawShape", shapeData);
      setCurrPos(null);
    }

    setDrawing(false);
  };

  const finalizeText = () => {
    if (!activeTextBox) return;
    if (activeTextBox.text.trim()) {
      const ctx = ctxRef.current;
      if (!ctx) return;

      const fontSize = activeTextBox.fontSize;
      const fontColor = activeTextBox.color;

      const textarea = document.getElementById("active-text-box");
      const finalW = textarea ? textarea.clientWidth : activeTextBox.w;
      const finalH = textarea ? textarea.clientHeight : activeTextBox.h;

      const textData = {
        text: activeTextBox.text,
        x: activeTextBox.x + 4,
        y: activeTextBox.y + 4,
        w: finalW,
        h: finalH,
        maxWidth: finalW - 8,
        lineHeight: fontSize * 1.2,
        color: fontColor,
        bg: activeTextBox.bg,
        isSticky: activeTextBox.isSticky,
        fontSize,
        id: crypto.randomUUID()
      };

      if (activeTextBox.isSticky) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.15)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = activeTextBox.bg || "#fef08a";
        ctx.fillRect(textData.x - 4, textData.y - 4, textData.w, textData.h);
        ctx.restore();
      }

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = fontColor;
      ctx.font = `${fontSize}px sans-serif`;
      ctx.textBaseline = "top";
      wrapText(ctx, textData.text, textData.x, textData.y, textData.maxWidth, textData.lineHeight);

      historyRef.current.push({ type: "text", ...textData });
      redoStackRef.current = [];
      saveBoardHistory();
      socket.emit("drawText", textData);
    }
    setActiveTextBox(null);
  };

  const renderItem = (item) => {
    const ctx = ctxRef.current;
    if (!ctx) return;

    ctx.globalCompositeOperation = item.tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = item.color;
    ctx.fillStyle = item.color;
    ctx.lineWidth = item.size;

    if (item.type === "path") {
      ctx.beginPath();
      if (item.points.length > 0) {
        ctx.moveTo(item.points[0].x, item.points[0].y);
        for (let i = 1; i < item.points.length; i++) {
          ctx.lineTo(item.points[i].x, item.points[i].y);
        }
      }
      ctx.stroke();
    } else if (item.type === "shape") {
      const { shape, startPos, w, h } = item;
      if (shape === "rectangle") ctx.strokeRect(startPos.x, startPos.y, w, h);
      if (shape === "circle") {
        ctx.beginPath();
        ctx.ellipse(startPos.x + w / 2, startPos.y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
      if (shape === "triangle") {
        ctx.beginPath();
        ctx.moveTo(startPos.x + w / 2, startPos.y);
        ctx.lineTo(startPos.x, startPos.y + h);
        ctx.lineTo(startPos.x + w, startPos.y + h);
        ctx.closePath();
        ctx.stroke();
      }
      if (shape === "star") drawStar(ctx, startPos.x + w / 2, startPos.y + h / 2, 5, Math.abs(w / 2), Math.abs(w / 4));
    } else if (item.type === "text") {
      if (item.isSticky) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.15)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = item.bg || "#fef08a";
        ctx.fillRect(item.x - 4, item.y - 4, item.w || (item.maxWidth + 8), item.h || Math.max(150, item.lineHeight * 3));
        ctx.restore();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = item.color;
      ctx.font = `${item.fontSize}px sans-serif`;
      ctx.textBaseline = "top";
      wrapText(ctx, item.text, item.x, item.y, item.maxWidth, item.lineHeight);
    } else if (item.type === "uml") {
      renderUmlItem(ctx, item);
    }
  };

  const redrawHistory = (syncToPeers = true) => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    // Take a snapshot so mutations during iteration can't cause ghost items
    const snapshot = [...historyRef.current];
    saveBoardHistory();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    snapshot.forEach(item => renderItem(item));

    if (syncToPeers) {
      // Sync remote peers
      socket.emit("clearBoard");
      snapshot.forEach(item => {
        if (item.type === "path" && item.points?.length > 0) {
          socket.emit("beginPath", { id: item.id, x: item.points[0].x, y: item.points[0].y, color: item.color, size: item.size, tool: item.tool });
          for (let i = 1; i < item.points.length; i++) {
            socket.emit("draw", { id: item.id, x: item.points[i].x, y: item.points[i].y });
          }
        } else if (item.type === "shape") {
          socket.emit("drawShape", { shape: item.shape, startPos: item.startPos, w: item.w, h: item.h, color: item.color, size: item.size, tool: item.tool });
        } else if (item.type === "text") {
          socket.emit("drawText", { 
             text: item.text, x: item.x, y: item.y, w: item.w, h: item.h, 
             maxWidth: item.maxWidth, lineHeight: item.lineHeight, 
             color: item.color, bg: item.bg, isSticky: item.isSticky, fontSize: item.fontSize 
          });
        } else if (item.type === "uml") {
          socket.emit("drawUml", item);
        }
      });
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;
    historyRef.current = [];
    redoStackRef.current = [];
    remotePathsRef.current = {};
    currentPathRef.current = null;
    saveBoardHistory();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    socket.emit("clearBoard");
  };

  const drawStar = (ctx, cx, cy, spikes, outerRadius, innerRadius) => {
    let rot = (Math.PI / 2) * 3;
    let step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.stroke();
  };

  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const msg = {
      id: crypto.randomUUID(),
      sender: username,
      text: chatInput.trim(),
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, msg]);
    socket.emit("chatMessage", msg);
    setChatInput("");
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setToastMessage("Link copied! Share with your team.");
    setTimeout(() => setToastMessage(""), 3000);
  };

  const sendAiMessage = (e) => {
    e.preventDefault();
    if (!aiInput.trim()) return;

    const userMsg = { role: "user", text: aiInput.trim() };
    setAiMessages(prev => [...prev, userMsg]);
    
    // Emit to backend for Gemini processing
    socket.emit("askAi", { prompt: aiInput.trim(), history: historyRef.current });
    
    setAiInput("");
  };

  const boardName = (() => {
    try {
      const saved = localStorage.getItem("recent_boards");
      const parsed = saved ? JSON.parse(saved) : [];
      const found = parsed.find((b) => b.id === roomId);
      return found?.name || "Untitled Diagram";
    } catch {
      return "Untitled Diagram";
    }
  })();

  const shortRoomId = roomId.slice(0, 8);

  return (
    <div className="h-screen w-screen overflow-hidden canvas-dot-grid bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface relative font-body selection:bg-light-primary-container selection:text-light-on-primary">

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        className={cn(
          "absolute inset-0 z-10 touch-none",
          tool === "brush" ? "cursor-pencil" :
            tool === "eraser" ? "cursor-eraser" :
              "cursor-crosshair"
        )}
        onMouseDown={startDrawing}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
      />

      {/* Shape/Text Preview Layer */}
      {drawing && startPos && currPos && (
        <svg className="absolute inset-0 pointer-events-none z-10" width="100%" height="100%">
          {tool === "text" && (
            <rect
              x={Math.min(startPos.x, currPos.x)}
              y={Math.min(startPos.y, currPos.y)}
              width={Math.max(100, Math.abs(currPos.x - startPos.x))}
              height={Math.max(40, Math.abs(currPos.y - startPos.y))}
              fill="none" stroke={color} strokeWidth={2} strokeDasharray="5,5"
            />
          )}
          {tool === "shape" && shape === "rectangle" && (
            <rect
              x={Math.min(startPos.x, currPos.x)}
              y={Math.min(startPos.y, currPos.y)}
              width={Math.abs(currPos.x - startPos.x)}
              height={Math.abs(currPos.y - startPos.y)}
              fill="none" stroke={color} strokeWidth={size}
            />
          )}
          {tool === "shape" && shape === "circle" && (
            <ellipse
              cx={startPos.x + (currPos.x - startPos.x) / 2}
              cy={startPos.y + (currPos.y - startPos.y) / 2}
              rx={Math.abs((currPos.x - startPos.x) / 2)}
              ry={Math.abs((currPos.y - startPos.y) / 2)}
              fill="none" stroke={color} strokeWidth={size}
            />
          )}
          {tool === "shape" && shape === "triangle" && (
            <polygon
              points={`
                ${startPos.x + (currPos.x - startPos.x) / 2},${startPos.y} 
                ${startPos.x},${currPos.y} 
                ${currPos.x},${currPos.y}
              `}
              fill="none" stroke={color} strokeLinejoin="round" strokeWidth={size}
            />
          )}
          {tool === "shape" && shape === "star" && (
            <path
              d={(() => {
                const w = currPos.x - startPos.x;
                const h = currPos.y - startPos.y;
                let rot = (Math.PI / 2) * 3;
                let step = Math.PI / 5;
                const cx = startPos.x + w / 2;
                const cy = startPos.y + h / 2;
                const outerRadius = Math.abs(w / 2);
                const innerRadius = Math.abs(w / 4);
                let path = `M ${cx} ${cy - outerRadius}`;
                for (let i = 0; i < 5; i++) {
                  path += ` L ${cx + Math.cos(rot) * outerRadius} ${cy + Math.sin(rot) * outerRadius}`;
                  rot += step;
                  path += ` L ${cx + Math.cos(rot) * innerRadius} ${cy + Math.sin(rot) * innerRadius}`;
                  rot += step;
                }
                path += " Z";
                return path;
              })()}
              fill="none" stroke={color} strokeLinejoin="round" strokeWidth={size}
            />
          )}
        </svg>
      )}

      {/* Active Text Box Overlay */}
      {activeTextBox && (
        <>
          {/* Text Box Options Menu */}
          <div
            className="absolute z-50 flex items-center gap-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-xl rounded-md p-2.5"
            style={{
              left: activeTextBox.x,
              top: Math.max(10, activeTextBox.y - 85),
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wider mb-1 px-1">Color</span>
              <div className="relative w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant shadow-sm cursor-pointer mx-auto" style={{ backgroundColor: activeTextBox.color }}>
                <input
                  type="color"
                  value={activeTextBox.color}
                  onChange={(e) => setActiveTextBox({ ...activeTextBox, color: e.target.value })}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>

            <div className="h-8 w-px bg-light-outline-variant dark:bg-dark-outline-variant" />

            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wider mb-1 px-1">Size</span>
              <div className="flex items-center gap-2 px-1">
                <input
                  type="range"
                  min="12"
                  max="96"
                  value={activeTextBox.fontSize}
                  onChange={(e) => setActiveTextBox({ ...activeTextBox, fontSize: Number(e.target.value) })}
                  className="w-24 accent-light-primary dark:accent-dark-primary cursor-pointer h-1.5 bg-light-surface-container-high dark:bg-dark-surface-container-high rounded-full appearance-none outline-none"
                />
                <span className="font-mono text-mono-sm w-8 text-center text-light-on-surface dark:text-dark-on-surface tabular-nums">{activeTextBox.fontSize}</span>
              </div>
            </div>

            {activeTextBox.isSticky && (
               <>
                 <div className="h-8 w-px bg-light-outline-variant dark:bg-dark-outline-variant" />
                 <div className="flex flex-col">
                   <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wider mb-1 px-1">Note Base</span>
                   <div className="relative w-7 h-7 rounded border border-light-outline-variant dark:border-dark-outline-variant shadow-sm cursor-pointer mx-auto" style={{ backgroundColor: activeTextBox.bg }}>
                     <input
                       type="color"
                       value={activeTextBox.bg}
                       onChange={(e) => setActiveTextBox({ ...activeTextBox, bg: e.target.value })}
                       className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                     />
                   </div>
                 </div>
               </>
            )}

            <div className="h-8 w-px bg-light-outline-variant dark:bg-dark-outline-variant" />
            <button
              onClick={() => finalizeText()}
              className="bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md px-4 py-1.5 rounded hover:bg-light-primary-container transition-colors shadow-sm"
            >
              Done
            </button>
          </div>

          <textarea
            id="active-text-box"
            autoFocus
            className="absolute bg-transparent outline-none overflow-hidden z-40 custom-scrollbar"
            style={{
              left: activeTextBox.x,
              top: activeTextBox.y,
              width: activeTextBox.w,
              height: activeTextBox.h,
              color: activeTextBox.color,
              backgroundColor: activeTextBox.bg || "transparent",
              fontSize: `${activeTextBox.fontSize}px`,
              fontFamily: "Instrument Sans, sans-serif",
              border: activeTextBox.isSticky ? "none" : `2px dashed ${activeTextBox.color}`,
              boxShadow: activeTextBox.isSticky ? "0 4px 10px rgba(0,0,0,0.15)" : "0 0 0 2px rgba(255,255,255,0.5)",
              padding: "4px",
              resize: "both",
              minWidth: "100px",
              minHeight: "40px",
            }}
            value={activeTextBox.text}
            onChange={(e) => setActiveTextBox({ ...activeTextBox, text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                finalizeText();
              }
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          />
        </>
      )}

      {/* Cursors */}
      {Object.entries(cursors).map(([id, cur]) => (
        <div
          key={id}
          className="absolute z-20 pointer-events-none transition-transform duration-75 ease-linear flex items-center gap-1"
          style={{ transform: `translate(${cur.x}px, ${cur.y}px)` }}
        >
          <MousePointer2 className="w-4 h-4 text-light-secondary dark:text-dark-secondary fill-current drop-shadow-sm" />
          <div className="bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm px-2 py-0.5 rounded-full whitespace-nowrap shadow-sm">
            {cur.username}
          </div>
        </div>
      ))}

      {/* Top HUD Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-4 p-4 sm:p-6 pointer-events-none">
        {/* Top-Left: Navigation & Board Identity Pill */}
        <div className="pointer-events-auto flex items-center gap-2 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
          >
            <ArrowLeft size={16} className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
            <span className="font-label text-label-md">Boards</span>
          </button>

          <div className="h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant" />

          <div className="hidden sm:flex items-center gap-2.5 px-2">
            <div className="w-6 h-6 rounded-sm bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary">
              <PenTool size={13} aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight max-w-[180px] truncate">
                {boardName}
              </h1>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-light-secondary dark:bg-dark-secondary" aria-hidden="true" />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Synced · Room {shortRoomId}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Center: Non-colliding Toast Notification */}
        {toastMessage && (
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-full bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface shadow-md border border-light-outline-variant/20"
          >
            <CheckCircle2 size={16} className="text-success shrink-0" aria-hidden="true" />
            <span className="font-label text-label-md">{toastMessage}</span>
          </div>
        )}

        {/* Top-Right: Presence Stack & Collaboration Controls */}
        <div className="pointer-events-auto flex items-center gap-2 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-1.5 shadow-sm">
          {/* Collaborator Avatar Stack */}
          {roomUsers.length > 0 && (
            <>
              <div className="hidden md:flex items-center gap-1.5 px-2" aria-label="Active collaborators">
                {roomUsers.slice(0, 4).map((u, idx) => {
                  const isIdle = u.status === "idle";
                  return (
                    <div
                      key={u.id}
                      title={`${u.username} (${isIdle ? "Away" : "Active"})`}
                      className={cn(
                        "relative inline-flex items-center justify-center w-8 h-8 rounded-full ring-2 ring-light-surface-container-lowest dark:ring-dark-surface-container-low font-label text-label-sm",
                        idx % 2 === 0
                          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                          : "bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
                      )}
                    >
                      {getInitials(u.username)}
                      <span
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-light-surface-container-lowest dark:ring-dark-surface-container-low",
                          isIdle ? "bg-warning" : "bg-success"
                        )}
                      />
                    </div>
                  );
                })}
                {roomUsers.length > 4 && (
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-1 tabular-nums">
                    +{roomUsers.length - 4}
                  </span>
                )}
              </div>
              <div className="hidden md:block h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant" />
            </>
          )}

          {/* Persistent Chat Toggle */}
          <button
            type="button"
            onClick={() => setDrawerOpen(!drawerOpen)}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded transition-colors duration-state-change",
              drawerOpen
                ? "bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary"
                : "text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
            )}
          >
            <MessageSquare size={16} className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
            <span className="font-label text-label-md">Chat</span>
            {unreadCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm tabular-nums">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {/* AI Assistant Toggle */}
          <button
            type="button"
            onClick={() => setIsAiOpen((prev) => !prev)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-90 transition-opacity duration-state-change",
              isAiOpen && "ring-2 ring-light-secondary dark:ring-dark-secondary ring-offset-1"
            )}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span className="font-label text-label-md">Ask AI</span>
          </button>

          {/* Primary Share Action */}
          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container transition-colors duration-state-change shadow-sm"
          >
            <Share2 size={15} aria-hidden="true" />
            <span className="font-label text-label-md">Share</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle studio theme"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change"
          >
            {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Bottom Centered Two-Tier Floating Dock */}
      <footer className="absolute bottom-0 left-0 right-0 z-30 flex flex-col items-center gap-2.5 p-4 sm:p-5 pointer-events-none select-none touch-none">
        {/* Click-to-Open Shapes Popover */}
        {isShapesOpen && (
          <div className="pointer-events-auto bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-2 shadow-xl flex items-center gap-1.5">
            <ShapeButton
              icon={<Square size={18} />}
              label="Rectangle"
              active={tool === "shape" && shape === "rectangle"}
              onClick={() => {
                setTool("shape");
                setShape("rectangle");
                setIsShapesOpen(false);
              }}
            />
            <ShapeButton
              icon={<CircleIcon size={18} />}
              label="Circle"
              active={tool === "shape" && shape === "circle"}
              onClick={() => {
                setTool("shape");
                setShape("circle");
                setIsShapesOpen(false);
              }}
            />
            <ShapeButton
              icon={<Triangle size={18} />}
              label="Triangle"
              active={tool === "shape" && shape === "triangle"}
              onClick={() => {
                setTool("shape");
                setShape("triangle");
                setIsShapesOpen(false);
              }}
            />
            <ShapeButton
              icon={<Star size={18} />}
              label="Star"
              active={tool === "shape" && shape === "star"}
              onClick={() => {
                setTool("shape");
                setShape("star");
                setIsShapesOpen(false);
              }}
            />
          </div>
        )}

        {/* Contextual Property Strip (Tier 1) */}
        <div className="pointer-events-auto flex items-center gap-3 px-3 py-1.5 rounded-md bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
          <div className="flex items-center gap-1.5" aria-label="Stroke colors">
            {[
              { hex: "#0037B0", label: "Cobalt ink" },
              { hex: "#006A61", label: "Teal ink" },
              { hex: "#1A1B23", label: "Charcoal ink" },
              { hex: "#BA1A1A", label: "Crimson ink" },
            ].map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.label}
                onClick={() => setColor(swatch.hex)}
                className={cn(
                  "w-4 h-4 rounded-full transition-transform",
                  color.toLowerCase() === swatch.hex.toLowerCase()
                    ? "ring-2 ring-light-primary dark:ring-dark-primary ring-offset-2 ring-offset-light-surface-container-lowest dark:ring-offset-dark-surface-container-low scale-110"
                    : "hover:scale-110"
                )}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
            <div
              className="relative w-5 h-5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant shadow-sm cursor-pointer ml-1"
              style={{ backgroundColor: color }}
              title="Custom color"
            >
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          <div className="h-4 w-px bg-light-outline-variant dark:bg-dark-outline-variant" />

          <div className="flex items-center gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Stroke
            </span>
            <input
              type="range"
              min="1"
              max="24"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="w-20 accent-light-primary dark:accent-dark-primary cursor-pointer h-1.5 bg-light-surface-container-high dark:bg-dark-surface-container-high rounded-full appearance-none outline-none"
            />
            <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums w-8">
              {size}px
            </span>
          </div>
        </div>

        {/* Primary Tool Dock (Tier 2) */}
        <nav
          aria-label="Canvas tools"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-1.5 shadow-lg"
        >
          <ToolButton icon={<MousePointer2 size={18} />} label="Select" active={tool === "select"} onClick={() => { setTool("select"); setShape(null); setIsShapesOpen(false); }} />
          <ToolButton icon={<Pencil size={18} />} label="Brush" active={tool === "brush"} onClick={() => { setTool("brush"); setShape(null); setIsShapesOpen(false); }} />
          <ToolButton icon={<Eraser size={18} />} label="Eraser" active={tool === "eraser"} onClick={() => { setTool("eraser"); setShape(null); setIsShapesOpen(false); }} />
          <ToolButton icon={<Type size={18} />} label="Text" active={tool === "text"} onClick={() => { setTool("text"); setShape(null); setIsShapesOpen(false); }} />
          <ToolButton icon={<StickyNote size={18} />} label="Sticky" active={tool === "sticky"} onClick={() => { setTool("sticky"); setShape(null); setIsShapesOpen(false); }} />

          <div className="h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant mx-1" />

          <button
            type="button"
            onClick={() => {
              setIsShapesOpen((prev) => !prev);
              setIsUmlPanelOpen(false);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 h-9 rounded font-label text-label-md transition-colors duration-state-change",
              tool === "shape" || isShapesOpen
                ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm"
                : "text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
            )}
          >
            <Square size={16} />
            <span>Shapes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsShapesOpen(false);
              if (isUmlPanelOpen) {
                setIsUmlPanelOpen(false);
                if (tool === "uml") {
                  setTool("brush");
                  setUmlMode(null);
                  setUmlConfig(null);
                }
              } else {
                setIsUmlPanelOpen(true);
                setTool("uml");
              }
            }}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 h-9 rounded font-label text-label-md transition-colors duration-state-change",
              tool === "uml" || isUmlPanelOpen
                ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm"
                : "text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
            )}
          >
            <GitBranch size={16} className={tool === "uml" || isUmlPanelOpen ? "" : "text-light-primary dark:text-dark-primary"} />
            <span>UML</span>
          </button>

          <button
            type="button"
            onClick={handleAutoShapeCorrect}
            title="Auto shape correct last drawn stroke"
            className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
          >
            <Wand2 size={16} className="text-light-secondary dark:text-dark-secondary" aria-hidden="true" />
            <span>Auto Shape</span>
          </button>

          <div className="h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant mx-1" />

          <ToolButton icon={<Undo2 size={18} />} label="Undo (Ctrl+Z)" active={false} onClick={undo} />
          <ToolButton icon={<Redo2 size={18} />} label="Redo (Ctrl+Y)" active={false} onClick={redo} />

          <div className="h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant mx-1" />

          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 px-2.5 h-9 rounded font-label text-label-md text-light-error dark:text-dark-error hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/40 transition-colors"
          >
            Clear
          </button>
        </nav>
      </footer>

      {/* Right Collaboration Drawer (Chat / People) */}
      <aside
        className={cn(
          "fixed top-20 right-6 bottom-28 z-40 w-80 sm:w-96 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg shadow-xl flex flex-col overflow-hidden transition-all duration-surface-enter ease-surface-enter",
          drawerOpen
            ? "translate-x-0 opacity-100 pointer-events-auto"
            : "translate-x-[110%] opacity-0 pointer-events-none"
        )}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between shrink-0">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Room Collaboration
          </h2>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close drawer"
            className="p-1 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Horizontal Tabs */}
        <div role="tablist" className="flex border-b border-light-outline-variant dark:border-dark-outline-variant px-2 shrink-0">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "chat"}
            onClick={() => setActiveTab("chat")}
            className={cn(
              "flex-1 py-2.5 px-3 border-b-2 font-label text-label-md transition-colors",
              activeTab === "chat"
                ? "border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary"
                : "border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface"
            )}
          >
            Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "people"}
            onClick={() => setActiveTab("people")}
            className={cn(
              "flex-1 py-2.5 px-3 border-b-2 font-label text-label-md transition-colors tabular-nums",
              activeTab === "people"
                ? "border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary"
                : "border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface"
            )}
          >
            People ({roomUsers.length})
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-hidden relative">
          {/* Chat Tab */}
          <div className={cn("absolute inset-0 flex flex-col transition-opacity duration-200", activeTab === "chat" ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none")}>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant text-sm gap-2">
                  <MessageSquare size={28} className="opacity-50" />
                  <p className="font-body text-body-sm">No messages yet.</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.sender === username;
                  return (
                    <div key={msg.id} className={cn("flex flex-col max-w-[85%]", isMe ? "ml-auto items-end" : "mr-auto items-start")}>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1 tabular-nums">
                        {isMe ? "You" : msg.sender} · {format(msg.timestamp, "HH:mm")}
                      </span>
                      <div
                        className={cn(
                          "px-3.5 py-2.5 rounded-md font-body text-body-sm leading-relaxed",
                          isMe
                            ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                            : "bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface"
                        )}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendChatMessage} className="p-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Message room..."
                className="flex-1 px-3 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                aria-label="Send message"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary disabled:opacity-30 transition-colors"
              >
                <Send size={15} />
              </button>
            </form>
          </div>

          {/* People Tab */}
          <div className={cn("absolute inset-0 flex flex-col overflow-y-auto p-4 gap-2.5 transition-opacity duration-200 custom-scrollbar", activeTab === "people" ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none")}>
            {roomUsers.map((u) => {
              const isMe = u.username === username;
              const isIdle = u.status === "idle";
              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between p-2.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative w-8 h-8 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-label text-label-sm">
                      {getInitials(u.username)}
                      <span
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-light-surface-container-low dark:ring-dark-surface-container",
                          isIdle ? "bg-warning" : "bg-success"
                        )}
                      />
                    </div>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {u.username} {isMe && <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-sm">(You)</span>}
                    </span>
                  </div>
                  <span className={cn("font-label text-label-sm", isIdle ? "text-warning" : "text-light-secondary dark:text-dark-secondary")}>
                    {isIdle ? "Away" : "Active"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Share Modal */}
      {isShareModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-light-on-surface/40 backdrop-blur-sm px-4"
          onClick={() => setIsShareModalOpen(false)}
        >
          <article
            onClick={(e) => e.stopPropagation()}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant max-w-md w-full rounded-lg shadow-xl p-6 flex flex-col gap-4"
          >
            <header className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Share Board
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Anyone with the link can collaborate in real time
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex flex-col gap-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!shareEmail.trim() || shareLoading) return;
                  setShareLoading(true);
                  try {
                    const res = await fetch(`${API_BASE}/api/share-email`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        email: shareEmail.trim(),
                        link: window.location.href,
                        senderName: username,
                      }),
                    });
                    const data = await res.json();
                    if (res.ok) {
                      setShareEmail("");
                      setIsShareModalOpen(false);
                      setToastMessage("Invitation email sent!");
                    } else {
                      setToastMessage(data.message || "Failed to send email.");
                    }
                  } catch {
                    setToastMessage("Could not reach the server.");
                  } finally {
                    setShareLoading(false);
                    setTimeout(() => setToastMessage(""), 3000);
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="email"
                  required
                  placeholder="teammate@company.com"
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  className="flex-1 px-3 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                />
                <button
                  type="submit"
                  disabled={shareLoading}
                  className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  <Mail size={15} />
                  {shareLoading ? "Sending..." : "Send Invite"}
                </button>
              </form>

              <div className="flex items-center gap-2 p-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <span className="flex-1 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate select-all">
                  {window.location.href}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    copyShareLink();
                    setIsShareModalOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high transition-colors"
                >
                  <Copy size={14} />
                  <span>Copy</span>
                </button>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* UML Diagram Panel */}
      <UmlPanel
        isOpen={isUmlPanelOpen}
        umlActiveTab={umlActiveTab}
        setUmlActiveTab={setUmlActiveTab}
        umlMode={umlMode}
        onSelectElement={(type, config) => {
          setUmlMode(type);
          setUmlConfig(config);
          setTool("uml");
        }}
        onOpenClassModal={() => {
          setUmlClassModal({ name: "ClassName", attributes: ["- attribute: Type"], methods: ["+ method(): void"] });
        }}
        onClose={() => {
          setIsUmlPanelOpen(false);
          if (tool === "uml") { setTool("brush"); setUmlMode(null); setUmlConfig(null); }
        }}
      />

      {/* UML Class Config Modal */}
      <UmlClassModal
        data={umlClassModal}
        onChange={setUmlClassModal}
        onPlace={() => {
          setUmlMode("class");
          setUmlConfig({
            name: umlClassModal.name,
            attributes: umlClassModal.attributes.filter(a => a.trim()),
            methods: umlClassModal.methods.filter(m => m.trim()),
          });
          setTool("uml");
          setUmlClassModal(null);
        }}
        onClose={() => setUmlClassModal(null)}
      />

      {/* Bottom-Right AI Assistant Overlay (Non-colliding) */}
      <aside
        className={cn(
          "fixed bottom-28 right-6 w-80 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-xl rounded-lg flex flex-col transition-all duration-surface-enter z-[100] overflow-hidden origin-bottom-right",
          isAiOpen ? "h-[400px] opacity-100 scale-100" : "h-0 opacity-0 scale-95 pointer-events-none"
        )}
      >
        <div className="bg-light-secondary dark:bg-dark-secondary px-4 py-3 flex items-center justify-between text-light-on-secondary dark:text-dark-on-secondary shrink-0">
          <div className="flex items-center gap-2 font-title text-title-md">
            <Sparkles size={16} />
            AI Assistant
          </div>
          <button
            type="button"
            onClick={() => setIsAiOpen(false)}
            aria-label="Close AI Assistant"
            className="hover:bg-black/10 p-1 rounded transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {aiMessages.map((msg, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] rounded-md px-3.5 py-2.5 font-body text-body-sm leading-relaxed",
                msg.role === "ai"
                  ? "bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface mr-auto"
                  : "bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary ml-auto"
              )}
            >
              {msg.text}
            </div>
          ))}
          <div ref={aiMessagesEndRef} />
        </div>

        <form onSubmit={sendAiMessage} className="p-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-2 shrink-0">
          <input
            type="text"
            className="flex-1 px-3 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 focus:outline-none focus:border-light-secondary focus-visible:ring-2 focus-visible:ring-light-secondary"
            placeholder="e.g. change circle to red"
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
          />
          <button
            type="submit"
            disabled={!aiInput.trim()}
            aria-label="Send AI prompt"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary disabled:opacity-40 transition-colors"
          >
            <Send size={15} />
          </button>
        </form>
      </aside>

    </div>
  );
}

// Architectural Studio Tool Buttons
function ToolButton({ icon, label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "inline-flex items-center justify-center w-9 h-9 rounded transition-colors duration-state-change",
        active
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm"
          : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface"
      )}
    >
      {icon}
    </button>
  );
}

function ShapeButton({ icon, label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 px-3 py-2 rounded transition-colors duration-state-change",
        active
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm"
          : "text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
      )}
    >
      {icon}
      <span className="font-label text-label-sm">{label}</span>
    </button>
  );
}