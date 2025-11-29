import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  Stack,
  IconButton,
  Button,
  Avatar,
  Chip,
  Tooltip,
  Snackbar,
  Alert
} from "@mui/material";
import UndoOutlinedIcon from '@mui/icons-material/UndoOutlined';
import RedoOutlinedIcon from '@mui/icons-material/RedoOutlined';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import BackspaceOutlinedIcon from '@mui/icons-material/BackspaceOutlined';
import CropSquareOutlinedIcon from '@mui/icons-material/CropSquareOutlined';
import CircleOutlinedIcon from '@mui/icons-material/CircleOutlined';
import TextFieldsOutlinedIcon from '@mui/icons-material/TextFieldsOutlined';
import { useParams, useLocation, useNavigate } from "react-router-dom";
import "./whiteboard.css";
import { io } from "socket.io-client";

const SIDEBAR_WIDTH = 240;
const APPBAR_HEIGHT = 64;

// Minimal fabric.js-like canvas simulation
const fabric = {
  Canvas: function(element, options) {
    this.element = element;
    this.ctx = element.getContext('2d');
    this.isDrawingMode = false;
    this.backgroundColor = options.backgroundColor || '#fff';
    this.width = options.width || 800;
    this.height = options.height || 600;
    this.objects = [];
    this.activeObject = null;
    this.listeners = {};

    element.width = this.width;
    element.height = this.height;
    this.ctx.fillStyle = this.backgroundColor;
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Drawing state
    this.isDrawing = false;
    this.lastX = 0;
    this.lastY = 0;

    // Event handling
    element.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    element.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    element.addEventListener('mouseup', (e) => this.handleMouseUp(e));

    return this;
  },

  PencilBrush: function(canvas) {
    this.canvas = canvas;
    this.color = '#000';
    this.width = 3;
    return this;
  }
};

fabric.Canvas.prototype.handleMouseDown = function(e) {
  const rect = this.element.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  if (this.isDrawingMode) {
    this.isDrawing = true;
    this.lastX = x;
    this.lastY = y;
    this.ctx.beginPath();
    this.ctx.moveTo(x, y);
  }

  this.fire('mouse:down', { e, pointer: { x, y } });
};

fabric.Canvas.prototype.handleMouseMove = function(e) {
  const rect = this.element.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  if (this.isDrawingMode && this.isDrawing) {
    this.ctx.strokeStyle = this.freeDrawingBrush.color;
    this.ctx.lineWidth = this.freeDrawingBrush.width;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';

    this.ctx.lineTo(x, y);
    this.ctx.stroke();

    this.lastX = x;
    this.lastY = y;
  }

  this.fire('mouse:move', { e, pointer: { x, y } });
};

fabric.Canvas.prototype.handleMouseUp = function(e) {
  if (this.isDrawingMode && this.isDrawing) {
    this.isDrawing = false;
    this.fire('path:created', {});
  }

  const rect = this.element.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  this.fire('mouse:up', { e, pointer: { x, y } });
};

fabric.Canvas.prototype.on = function(event, handler) {
  if (!this.listeners[event]) this.listeners[event] = [];
  this.listeners[event].push(handler);
};

fabric.Canvas.prototype.off = function(event, handler) {
  if (!this.listeners[event]) return;
  if (handler) {
    this.listeners[event] = this.listeners[event].filter(h => h !== handler);
  } else {
    this.listeners[event] = [];
  }
};

fabric.Canvas.prototype.fire = function(event, data) {
  if (this.listeners[event]) {
    this.listeners[event].forEach(handler => handler(data));
  }
};

fabric.Canvas.prototype.clear = function() {
  this.ctx.fillStyle = this.backgroundColor;
  this.ctx.fillRect(0, 0, this.width, this.height);
  this.objects = [];
};

fabric.Canvas.prototype.getPointer = function(e) {
  const rect = this.element.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
};

fabric.Canvas.prototype.toDataURL = function(options = {}) {
  const format = options.format || 'png';
  return this.element.toDataURL(`image/${format}`);
};

fabric.Canvas.prototype.getImageData = function() {
  return this.element.toDataURL();
};

fabric.Canvas.prototype.loadFromDataURL = function(dataURL, callback) {
  const img = new Image();
  img.onload = () => {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ctx.fillStyle = this.backgroundColor;
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.ctx.drawImage(img, 0, 0);
    if (callback) callback();
  };
  img.src = dataURL;
};

fabric.Canvas.prototype.dispose = function() {};

const TOOL_ICONS = {
  pen: <EditOutlinedIcon sx={{ fontSize: 28 }} />,
  eraser: <BackspaceOutlinedIcon sx={{ fontSize: 28 }} />,
  rect: <CropSquareOutlinedIcon sx={{ fontSize: 28 }} />,
  circle: <CircleOutlinedIcon sx={{ fontSize: 28 }} />,
  text: <TextFieldsOutlinedIcon sx={{ fontSize: 28 }} />,
};

function getQueryParam(search, key) {
  return new URLSearchParams(search).get(key) || "";
}

export default function Whiteboard() {
  const { roomCode } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const username = getQueryParam(location.search, "username");
  const password = getQueryParam(location.search, "password");
  const isCreate = getQueryParam(location.search, "create");
  const [users, setUsers] = useState([]);
  const canvasRef = useRef(null);
  const [canvas, setCanvas] = useState(null);
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#333");
  const [history, setHistory] = useState([]);
  const [historyStep, setHistoryStep] = useState(-1);
  const [joinError, setJoinError] = useState("");
  const [showError, setShowError] = useState(false);

  // For shape drawing
  const [isDrawingShape, setIsDrawingShape] = useState(false);
  const socketRef = useRef();
  const currentStrokePointsRef = useRef([]);
  const shapeStartRef = useRef(null);

  // Track self user and permissions
  const self = users.find(u => u.username === username);
  const canDraw = self?.canDraw;
  const isOwner = self?.isOwner;

  useEffect(() => {
    if (!roomCode || !username) return;
    socketRef.current = io('https://collaborative-whiteboard-with-real-time-i38g.onrender.com');
    if (isCreate) {
      socketRef.current.emit('create-room', { roomCode, username, password });
    } else {
      socketRef.current.emit('join-room', { roomCode, username, password });
    }
    socketRef.current.on('users-in-room', setUsers);
    socketRef.current.on('join-error', msg => {
      setJoinError(msg);
      setShowError(true);
      setTimeout(() => {
        navigate("/", { replace: true });
      }, 1800);
    });
    return () => socketRef.current.disconnect();
  }, [roomCode, username, password, isCreate, navigate]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const fabricCanvas = new fabric.Canvas(canvasRef.current, {
      backgroundColor: "#fff",
      width: Math.min(window.innerWidth * 0.9, 1700),
      height: Math.min(window.innerHeight * 0.75, 1300),
    });
    setCanvas(fabricCanvas);
    setTimeout(() => {
      const initialState = fabricCanvas.getImageData();
      setHistory([initialState]);
      setHistoryStep(0);
    }, 0);
    return () => { if (fabricCanvas.dispose) fabricCanvas.dispose(); };
  }, []);

  const applyRemoteDrawEvent = useCallback((event) => {
    if (!canvas) return;
    const ctx = canvas.ctx;
    if (event.type === "pen") {
      ctx.strokeStyle = event.color;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      event.points.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    } else if (event.type === "rect") {
      ctx.strokeStyle = event.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = event.alpha || 1;
      ctx.beginPath();
      ctx.strokeRect(event.start[0], event.start[1], event.width, event.height);
      if (event.fill) {
        ctx.fillStyle = event.color;
        ctx.globalAlpha = (event.alpha || 1) * 0.5;
        ctx.fillRect(event.start[0], event.start[1], event.width, event.height);
      }
      ctx.globalAlpha = 1;
    } else if (event.type === "circle") {
      ctx.strokeStyle = event.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = event.alpha || 1;
      ctx.beginPath();
      ctx.arc(event.center[0], event.center[1], event.radius, 0, 2 * Math.PI);
      ctx.stroke();
      if (event.fill) {
        ctx.fillStyle = event.color;
        ctx.globalAlpha = (event.alpha || 1) * 0.5;
        ctx.beginPath();
        ctx.arc(event.center[0], event.center[1], event.radius, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (event.type === "text") {
      ctx.fillStyle = event.color;
      ctx.font = event.font || "24px Arial";
      ctx.fillText(event.text, event.x, event.y);
    } else if (event.type === "eraser") {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      event.points.forEach(([x, y]) => {
        ctx.moveTo(x, y);
        ctx.arc(x, y, event.size || 10, 0, 2 * Math.PI);
      });
      ctx.fill();
      ctx.restore();
    }
  }, [canvas]);

  useEffect(() => {
    if (!canvas) return;
    if (tool === "pen") {
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
      canvas.freeDrawingBrush.color = color;
      canvas.freeDrawingBrush.width = 3;
    } else {
      canvas.isDrawingMode = false;
    }
  }, [canvas, tool, color]);

  useEffect(() => {
    if (!canvas || historyStep < 0 || !history[historyStep]) return;
    canvas.loadFromDataURL(history[historyStep]);
  }, [canvas, history, historyStep]);

  useEffect(() => {
    if (!canvas || !socketRef.current) return;
    socketRef.current.on('init-canvas', (allEvents) => {
      if (!canvas) return;
      canvas.clear();
      allEvents.forEach(event => applyRemoteDrawEvent(event));
      setTimeout(() => saveToHistory(true), 10);
    });
    socketRef.current.on('draw', (event) => {
      applyRemoteDrawEvent(event);
    });
    socketRef.current.on('clear', () => {
      canvas.clear();
      setTimeout(() => saveToHistory(true), 10);
    });
    socketRef.current.on('undo', () => {
      setHistoryStep(prev => (prev > 0 ? prev - 1 : prev));
    });
    socketRef.current.on('redo', () => {
      setHistoryStep(prev => (prev < history.length - 1 ? prev + 1 : prev));
    });
    return () => {
      socketRef.current.off('init-canvas');
      socketRef.current.off('draw');
      socketRef.current.off('clear');
      socketRef.current.off('undo');
      socketRef.current.off('redo');
    };
  }, [canvas, applyRemoteDrawEvent, history.length]);

  useEffect(() => {
    if (!canvas) return;
    canvas.off("mouse:down");
    canvas.off("mouse:move");
    canvas.off("mouse:up");
    canvas.off("path:created");
    if (!canDraw) return;

    if (tool === "pen") {
      const handleMouseDown = (opt) => {
        currentStrokePointsRef.current = [[opt.pointer.x, opt.pointer.y]];
      };
      const handleMouseMove = (opt) => {
        currentStrokePointsRef.current = [
          ...currentStrokePointsRef.current,
          [opt.pointer.x, opt.pointer.y]
        ];
      };
      const handlePathCreated = () => {
        if (currentStrokePointsRef.current.length > 1 && socketRef.current) {
          socketRef.current.emit('draw', {
            type: "pen",
            color,
            points: currentStrokePointsRef.current,
          });
        }
        currentStrokePointsRef.current = [];
        setTimeout(() => saveToHistory(false), 10);
      };
      canvas.on("mouse:down", handleMouseDown);
      canvas.on("mouse:move", handleMouseMove);
      canvas.on("path:created", handlePathCreated);
      return () => {
        canvas.off("mouse:down", handleMouseDown);
        canvas.off("mouse:move", handleMouseMove);
        canvas.off("path:created", handlePathCreated);
      };
    }

    if (tool === "rect" || tool === "circle") {
      const handleMouseDown = (opt) => {
        shapeStartRef.current = { x: opt.pointer.x, y: opt.pointer.y };
        setIsDrawingShape(true);
      };
      const handleMouseUp = (opt) => {
        if (!isDrawingShape || !shapeStartRef.current) return;
        const startX = shapeStartRef.current.x;
        const startY = shapeStartRef.current.y;
        const endX = opt.pointer.x;
        const endY = opt.pointer.y;
        if (tool === "rect") {
          const event = {
            type: "rect",
            color,
            start: [startX, startY],
            width: endX - startX,
            height: endY - startY,
            fill: false,
            alpha: 1,
          };
          socketRef.current.emit('draw', event);
          applyRemoteDrawEvent(event);
        } else if (tool === "circle") {
          const centerX = (startX + endX) / 2;
          const centerY = (startY + endY) / 2;
          const radius = Math.sqrt(
            Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2)
          ) / 2;
          const event = {
            type: "circle",
            color,
            center: [centerX, centerY],
            radius,
            fill: false,
            alpha: 1,
          };
          socketRef.current.emit('draw', event);
          applyRemoteDrawEvent(event);
        }
        setIsDrawingShape(false);
        shapeStartRef.current = null;
        setTimeout(() => saveToHistory(false), 10);
      };
      canvas.on("mouse:down", handleMouseDown);
      canvas.on("mouse:up", handleMouseUp);
      return () => {
        canvas.off("mouse:down", handleMouseDown);
        canvas.off("mouse:up", handleMouseUp);
      };
    }

    if (tool === "text") {
      const handleMouseDown = (opt) => {
        const pointer = canvas.getPointer(opt.e);
        const text = prompt("Enter text:");
        if (text && socketRef.current) {
          const event = {
            type: "text",
            color,
            x: pointer.x,
            y: pointer.y,
            text,
            font: "24px Arial"
          };
          socketRef.current.emit('draw', event);
          applyRemoteDrawEvent(event);
        }
        setTimeout(() => saveToHistory(false), 10);
      };
      canvas.on("mouse:down", handleMouseDown);
      return () => {
        canvas.off("mouse:down", handleMouseDown);
      };
    }

    if (tool === "eraser") {
      let isErasing = false;
      let eraserPoints = [];
      const handleMouseDown = (opt) => {
        isErasing = true;
        eraserPoints = [[opt.pointer.x, opt.pointer.y]];
        const ctx = canvas.ctx;
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.arc(opt.pointer.x, opt.pointer.y, 10, 0, 2 * Math.PI);
        ctx.fill();
      };
      const handleMouseMove = (opt) => {
        if (!isErasing) return;
        eraserPoints.push([opt.pointer.x, opt.pointer.y]);
        const ctx = canvas.ctx;
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.arc(opt.pointer.x, opt.pointer.y, 10, 0, 2 * Math.PI);
        ctx.fill();
      };
      const handleMouseUp = () => {
        if (isErasing && socketRef.current) {
          socketRef.current.emit('draw', {
            type: "eraser",
            points: eraserPoints,
            size: 10
          });
        }
        canvas.ctx.globalCompositeOperation = "source-over";
        isErasing = false;
        eraserPoints = [];
        setTimeout(() => saveToHistory(false), 10);
      };
      canvas.on("mouse:down", handleMouseDown);
      canvas.on("mouse:move", handleMouseMove);
      canvas.on("mouse:up", handleMouseUp);
      return () => {
        canvas.off("mouse:down", handleMouseDown);
        canvas.off("mouse:move", handleMouseMove);
        canvas.off("mouse:up", handleMouseUp);
      };
    }
    return () => {
      canvas.off("mouse:down");
      canvas.off("mouse:move");
      canvas.off("mouse:up");
      canvas.off("path:created");
    };
  }, [canvas, tool, color, isDrawingShape, applyRemoteDrawEvent, canDraw]);

  const saveToHistory = useCallback((isRemote = false) => {
    if (!canvas) return;
    if (isRemote) {
      const imageData = canvas.getImageData();
      setHistory(prev => [...prev, imageData]);
      setHistoryStep(prev => prev + 1);
    } else {
      const imageData = canvas.getImageData();
      setHistory(prev => {
        const cut = prev.slice(0, historyStep + 1);
        return [...cut, imageData];
      });
      setHistoryStep(prev => prev + 1);
    }
  }, [canvas, historyStep]);

  const undo = () => {
    if (historyStep > 0 && canDraw) {
      setHistoryStep(historyStep - 1);
      if (socketRef.current) socketRef.current.emit('undo');
    }
  };
  const redo = () => {
    if (historyStep < history.length - 1 && canDraw) {
      setHistoryStep(historyStep + 1);
      if (socketRef.current) socketRef.current.emit('redo');
    }
  };
  const clearCanvas = () => {
    if (!canvas || !canDraw) return;
    canvas.clear();
    if (socketRef.current) socketRef.current.emit('clear');
    setTimeout(() => saveToHistory(false), 10);
  };
  const exportAsImage = () => {
    if (!canvas) return;
    const dataURL = canvas.toDataURL({ format: "png" });
    const link = document.createElement("a");
    link.href = dataURL;
    link.download = "whiteboard.png";
    link.click();
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        width: "100vw",
        bgcolor: "#f5efe7"
      }}
    >
      <Snackbar
        open={showError}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        onClose={() => setShowError(false)}
        autoHideDuration={2000}
      >
        <Alert severity="error" sx={{ width: "100%" }}>
          {joinError}
        </Alert>
      </Snackbar>
      <AppBar
        position="static"
        sx={{
          bgcolor: "#d8c4b6",
          color: "#213555",
          boxShadow: "0 2px 18px 0 rgba(62, 88, 121, 0.10)",
          borderBottom: "2px solid #3E5879",
          height: APPBAR_HEIGHT,
          borderRadius: 0,
          justifyContent: "center"
        }}
        elevation={0}
      >
        <Toolbar sx={{ minHeight: APPBAR_HEIGHT }}>
          <Typography
            variant="h6"
            sx={{
              flexGrow: 1,
              fontWeight: 800,
              fontSize: "1.35rem",
              letterSpacing: 0.5,
              background:
                "linear-gradient(90deg, #213555 45%, #3E5879 100%)",
              backgroundClip: "text",
              WebkitBackgroundClip: "text",
              color: "#D8C4B6",
              WebkitTextFillColor: "#D8C4B6",
              display: "flex",
              alignItems: "center"
            }}
          >
            C4ndY-Board
            <Box
              sx={{
                ml: 2,
                px: 1.8,
                py: 0.3,
                background: "#3E5879",
                color: "#fff",
                borderRadius: "7px",
                fontWeight: 600,
                fontSize: "1.01rem",
                letterSpacing: 1,
                border: "2px solid #d8c4b6",
                display: "inline-block",
                boxShadow: "0 2px 8px #3E58791a"
              }}
              component="span"
            >
              Room: {roomCode}
            </Box>
          </Typography>
          <Stack direction="row" spacing={1.3} alignItems="center">
            {Object.entries(TOOL_ICONS).map(([key, icon]) => (
              <Tooltip key={key} title={key.charAt(0).toUpperCase() + key.slice(1)}>
                <span>
                  <IconButton
                    color="inherit"
                    onClick={() => setTool(key)}
                    sx={{
                      bgcolor: tool === key ? "#3E5879" : "transparent",
                      color: tool === key ? "#fff" : "#213555",
                      borderRadius: "8px",
                      boxShadow: tool === key
                        ? "0 4px 24px #3E587988, 0 1.5px 4px #21355533"
                        : "0 2px 8px #3E58791a",
                      border: tool === key ? "2px solid #d8c4b6" : "2px solid transparent",
                      transition: "all 0.22s cubic-bezier(0.4,0,0.2,1)",
                      fontWeight: 700,
                      fontSize: "1.2rem",
                      "&:hover": {
                        bgcolor: tool === key ? "#273b53" : "#e5d3c6",
                        color: "#3E5879",
                        transform: "translateY(-2px) scale(1.12)",
                        borderColor: "#213555",
                        boxShadow: "0 8px 32px #3E587955, 0 2px 12px #21355522"
                      },
                      "&:active": {
                        bgcolor: "#213555",
                        color: "#d8c4b6",
                        boxShadow: "0 2px 8px #3E587955"
                      }
                    }}
                    disabled={!canDraw}
                  >
                    {icon}
                  </IconButton>
                </span>
              </Tooltip>
            ))}
            <Box sx={{ mx: 1 }}>
              <input
                type="color"
                style={{
                  width: 46,
                  height: 46,
                  border: "2.5px solid #3E5879",
                  borderRadius: "8px",
                  cursor: "pointer",
                  background: "#fff",
                  boxShadow: "0 3px 8px #3E58791a, 0 1.5px 4px #21355511",
                  transition: "all 0.22s cubic-bezier(0.4,0,0.2,1)"
                }}
                value={color}
                onChange={e => setColor(e.target.value)}
                title="Pick color"
                disabled={!canDraw}
              />
            </Box>
            <Tooltip title="Undo (Ctrl+Z)">
              <span>
                <IconButton
                  onClick={undo}
                  disabled={historyStep <= 0 || !canDraw}
                  sx={{
                    bgcolor: "#f5efe7",
                    color: "#3e5879",
                    borderRadius: "8px",
                    fontWeight: 700,
                    fontSize: "1.15rem",
                    border: "2px solid #d8c4b6",
                    boxShadow: "0 2px 8px #3E58791a",
                    transition: "all 0.2s",
                    "&:hover": {
                      bgcolor: "#d8c4b6",
                      color: "#213555",
                      boxShadow: "0 8px 22px #3E587955"
                    },
                    "&.Mui-disabled": {
                      opacity: 0.45,
                      color: "#bfb6ac",
                      boxShadow: "none"
                    }
                  }}
                >
                  <UndoOutlinedIcon sx={{ fontSize: 28 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Redo (Ctrl+Y)">
              <span>
                <IconButton
                  onClick={redo}
                  disabled={historyStep >= history.length - 1 || !canDraw}
                  sx={{
                    bgcolor: "#f5efe7",
                    color: "#3e5879",
                    borderRadius: "8px",
                    fontWeight: 700,
                    fontSize: "1.15rem",
                    border: "2px solid #d8c4b6",
                    boxShadow: "0 2px 8px #3E58791a",
                    transition: "all 0.2s",
                    "&:hover": {
                      bgcolor: "#d8c4b6",
                      color: "#213555",
                      boxShadow: "0 8px 22px #3E587955"
                    },
                    "&.Mui-disabled": {
                      opacity: 0.45,
                      color: "#bfb6ac",
                      boxShadow: "none"
                    }
                  }}
                >
                  <RedoOutlinedIcon sx={{ fontSize: 28 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Clear Canvas">
              <span>
                <IconButton
                  onClick={clearCanvas}
                  disabled={!canDraw}
                  sx={{
                    bgcolor: "#f5efe7",
                    color: "#e06b6b",
                    borderRadius: "8px",
                    fontWeight: 700,
                    fontSize: "1.18rem",
                    border: "2px solid #d8c4b6",
                    boxShadow: "0 2px 8px #3E58791a",
                    transition: "all 0.2s",
                    "&:hover": {
                      bgcolor: "#e06b6b",
                      color: "#fff",
                      borderColor: "#e06b6b",
                      boxShadow: "0 8px 22px #e06b6b55"
                    },
                    "&.Mui-disabled": {
                      opacity: 0.45,
                      color: "#bfb6ac",
                      boxShadow: "none"
                    }
                  }}
                >
                  <DeleteSweepOutlinedIcon sx={{ fontSize: 28 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Button
              variant="contained"
              onClick={exportAsImage}
              size="medium"
              sx={{
                ml: 2,
                background:
                  "linear-gradient(90deg, #3E5879 0%, #d8c4b6 100%)",
                color: "#fff",
                borderRadius: "8px",
                fontWeight: 900,
                px: 3,
                py: 1.5,
                fontSize: "1rem",
                textTransform: "none",
                boxShadow:
                  "0 5px 16px 0 rgba(62, 88, 121, 0.14), 0 1.5px 4px #21355533",
                letterSpacing: 0.04,
                transition: "all 0.23s cubic-bezier(0.36, 0, 0.36, 1.08)",
                "&:hover": {
                  background:
                    "linear-gradient(90deg, #213555 0%, #3E5879 100%)",
                  color: "#d8c4b6",
                  boxShadow:
                    "0 10px 34px 0 rgba(62, 88, 121, 0.18), 0 3px 12px #3E587944",
                  transform: "translateY(-2px) scale(1.06)"
                },
                "&:active": {
                  background:
                    "linear-gradient(90deg, #213555 0%, #d8c4b6 100%)",
                  color: "#fff",
                  boxShadow: "0 2px 8px #3E587955"
                }
              }}
            >
              Export PNG
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>
      <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
        <Box
          sx={{
            width: SIDEBAR_WIDTH,
            bgcolor: "#f5efe7",
            p: 3,
            borderRight: "2px solid #d8c4b6",
            borderTopLeftRadius: 0,
            borderTopRightRadius: 0,
            borderBottomRightRadius: "8px",
            boxShadow: "2px 0 18px 0 rgba(62, 88, 121, 0.08)",
            height: "100%",
            display: "flex",
            flexDirection: "column"
          }}
        >
          <Typography
            variant="h6"
            sx={{
              mb: 2,
              color: "#3E5879",
              fontWeight: 800,
              fontSize: "1.13rem"
            }}
          >
            Users ({users.length})
          </Typography>
          {users.map(u => (
            <Box
              key={u.id}
              sx={{
                display: "flex",
                alignItems: "center",
                mb: 1,
                bgcolor: u.username === username ? "#D8C4B6" : "transparent",
                borderRadius: "8px",
                p: 1,
                boxShadow: u.username === username
                  ? "0 2px 10px rgba(33,53,85,0.07)"
                  : "none",
                border:
                  u.username === username
                    ? "2px solid #3E5879"
                    : "2px solid transparent",
                transition: "all 0.18s"
              }}
            >
              <Avatar
                sx={{
                  mr: 1,
                  bgcolor: u.isOwner ? "#213555" : "#3E5879",
                  fontSize: 16,
                  width: 32,
                  height: 32,
                  color: "#fff",
                  fontWeight: 700,
                  letterSpacing: 0.5,
                  borderRadius: "8px"
                }}
              >
                {u.username?.slice(0, 2)?.toUpperCase() || "?"}
              </Avatar>
              <Typography
                variant="body1"
                sx={{
                  flexGrow: 1,
                  fontWeight: u.isOwner ? "bold" : "normal",
                  color: "#213555"
                }}
              >
                {u.username}
              </Typography>
              {u.isOwner && (
                <Chip
                  label="Owner"
                  size="small"
                  sx={{
                    ml: 1,
                    bgcolor: "#3E5879",
                    color: "#fff",
                    fontWeight: 700,
                    borderRadius: "8px"
                  }}
                />
              )}
              {isOwner && u.username !== username && (
                <Button
                  size="small"
                  sx={{
                    ml: 1,
                    minWidth: 0,
                    px: 1.6,
                    py: 0.5,
                    borderRadius: "8px",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    textTransform: "none",
                    background: u.canDraw
                      ? "linear-gradient(90deg, #3E5879 0%, #D8C4B6 100%)"
                      : "linear-gradient(90deg, #e06b6b 0%, #f5efe7 100%)",
                    color: u.canDraw ? "#fff" : "#3E5879",
                    border: u.canDraw ? "2px solid #3E5879" : "2px solid #e06b6b",
                    boxShadow: u.canDraw
                      ? "0 2px 8px #3E58791a"
                      : "0 2px 8px #e06b6b22",
                    transition: "all 0.22s cubic-bezier(0.4,0,0.2,1)",
                    "&:hover": {
                      background: u.canDraw
                        ? "linear-gradient(90deg, #213555 0%, #3E5879 100%)"
                        : "linear-gradient(90deg, #f5efe7 0%, #e06b6b 100%)",
                      color: u.canDraw ? "#D8C4B6" : "#e06b6b",
                      borderColor: "#213555",
                      boxShadow: "0 6px 18px #21355533, 0 2px 8px #3E58791a"
                    },
                    "&:active": {
                      background: u.canDraw
                        ? "linear-gradient(90deg, #3E5879 0%, #D8C4B6 100%)"
                        : "linear-gradient(90deg, #e06b6b 0%, #f5efe7 100%)",
                      color: "#fff",
                      boxShadow: "0 2px 8px #3E58791a"
                    }
                  }}
                  variant="contained"
                  onClick={() =>
                    socketRef.current.emit('set-can-draw', { userId: u.id, canDraw: !u.canDraw })
                  }
                >
                  {u.canDraw ? "Revoke Draw" : "Allow Draw"}
                </Button>
              )}
            </Box>
          ))}
        </Box>
        <Box sx={{ flexGrow: 1, minWidth: 0, position: "relative" }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              height: `calc(100vh - ${APPBAR_HEIGHT}px)`,
              p: 3,
              bgcolor: "#f5efe7",
              position: "relative"
            }}
          >
            <canvas
              ref={canvasRef}
              style={{
                border: "2.5px solid #3E5879",
                borderRadius: "8px",
                backgroundColor: "#fff",
                boxShadow: "0 7px 28px 0 rgba(62, 88, 121, 0.10)",
                cursor:
                  tool === "pen"
                    ? "crosshair"
                    : tool === "eraser"
                    ? "grab"
                    : "pointer"
              }}
              tabIndex={0}
              onPointerDown={e => {
                if (!canDraw) e.preventDefault();
              }}
              onMouseDown={e => {
                if (!canDraw) e.preventDefault();
              }}
              onTouchStart={e => {
                if (!canDraw) e.preventDefault();
              }}
            />
            {!canDraw && (
              <Box
                sx={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: "rgba(255,255,255,0.0)",
                  zIndex: 100,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "1.4rem", color: "#3E5879", fontWeight: 700,
                  pointerEvents: "auto",
                  borderRadius: "8px",
                  userSelect: "none"
                }}
              >
                <Box sx={{
                  background: "#fff",
                  border: "2px solid #3E5879",
                  borderRadius: "8px",
                  px: 4,
                  py: 2,
                  boxShadow: "0 2px 12px #3E58791a",
                  opacity: 0.97
                }}>
                  You do not have permission to draw.
                </Box>
              </Box>
            )}
          </Box>
          <Box
            sx={{
              position: "fixed",
              bottom: 20,
              right: 24,
              bgcolor: "background.paper",
              p: 1.5,
              borderRadius: "8px",
              boxShadow: 2,
              fontSize: "0.92rem",
              color: "#3E5879",
              background: "linear-gradient(90deg, #3E5879 0%, #d8c4b6 100%)",
              fontWeight: 700,
              letterSpacing: 0.2,
              zIndex: 99
            }}
          >
            Tool: {tool} | History: {historyStep + 1}/{history.length}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
