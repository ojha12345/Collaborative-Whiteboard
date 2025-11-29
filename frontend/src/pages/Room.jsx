import "./Room.css"
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  InputAdornment,
  IconButton
} from "@mui/material";
import MeetingRoomOutlinedIcon from "@mui/icons-material/MeetingRoomOutlined";
import AddCircleOutlineOutlinedIcon from "@mui/icons-material/AddCircleOutlineOutlined";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export default function Room() {
  const [roomCode, setRoomCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");         // For join
  const [createPassword, setCreatePassword] = useState(""); // For create
  const [showJoinPassword, setShowJoinPassword] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const navigate = useNavigate();

  const joinRoom = (e) => {
    e.preventDefault();
    if (roomCode && username)
      navigate(
        `/whiteboard/${roomCode}?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`
      );
  };

  const createRoom = () => {
    const newRoom = generateRoomCode();
    if (username)
      // Note: password optional, but always append param for consistency
      navigate(
        `/whiteboard/${newRoom}?username=${encodeURIComponent(username)}&password=${encodeURIComponent(createPassword)}&create=1`
      );
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        width: "100vw",
        bgcolor: "#f5efe7",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Paper
        elevation={8}
        sx={{
          p: { xs: 3, sm: 5 },
          borderRadius: 5,
          bgcolor: "#fff",
          boxShadow:
            "0 8px 40px rgba(33, 53, 85, 0.12), 0 1.5px 6px rgba(62, 88, 121, 0.09)",
          width: { xs: "90vw", sm: 400 },
          maxWidth: 420,
          minWidth: { xs: 0, sm: 340 },
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MeetingRoomOutlinedIcon
          sx={{
            fontSize: 54,
            color: "#3E5879",
            mb: 2,
            boxShadow: "0 2px 14px #d8c4b650",
            borderRadius: 2,
            bgcolor: "#f5efe7",
          }}
        />
        <Typography
          variant="h4"
          sx={{
            fontWeight: 800,
            letterSpacing: 1,
            mb: 2,
            textAlign: "center",
            background: "linear-gradient(90deg, #213555 50%, #3E5879 100%)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
            color: "transparent",
            WebkitTextFillColor: "transparent",
          }}
        >
          Join or Create a Room
        </Typography>
        <Box
          component="form"
          onSubmit={joinRoom}
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            width: "100%",
            alignItems: "center",
          }}
        >
          <TextField
            label="Username"
            variant="outlined"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            inputProps={{ maxLength: 20 }}
            sx={{
              width: "100%",
              bgcolor: "#f5efe7",
              borderRadius: 2,
              "& .MuiOutlinedInput-root": {
                bgcolor: "#f5efe7",
                borderRadius: 2,
              },
              "& .MuiInputLabel-root": { color: "#3E5879" },
            }}
            required
          />
          <TextField
            label="Room Code"
            variant="outlined"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            inputProps={{ maxLength: 8 }}
            sx={{
              width: "100%",
              bgcolor: "#f5efe7",
              borderRadius: 2,
              "& .MuiOutlinedInput-root": {
                bgcolor: "#f5efe7",
                borderRadius: 2,
              },
              "& .MuiInputLabel-root": { color: "#3E5879" },
            }}
            required
          />
          <TextField
            label="Password (if required)"
            type={showJoinPassword ? "text" : "password"}
            variant="outlined"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            sx={{
              width: "100%",
              bgcolor: "#f5efe7",
              borderRadius: 2,
              "& .MuiOutlinedInput-root": {
                bgcolor: "#f5efe7",
                borderRadius: 2,
              },
              "& .MuiInputLabel-root": { color: "#3E5879" },
            }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowJoinPassword((show) => !show)}
                    edge="end"
                  >
                    {showJoinPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={!roomCode || !username}
            startIcon={<MeetingRoomOutlinedIcon />}
            sx={{
              mt: 1,
              py: 1.2,
              fontWeight: 700,
              fontSize: "1rem",
              borderRadius: 3,
              background: "linear-gradient(90deg, #3E5879 0%, #d8c4b6 100%)",
              color: "#fff",
              boxShadow: "0 3px 12px #3E587944",
              textTransform: "none",
              letterSpacing: 0.5,
              transition: "all 0.2s cubic-bezier(0.4,0,0.2,1)",
              "&:hover": {
                background: "linear-gradient(90deg, #213555 0%, #3E5879 100%)",
                color: "#d8c4b6",
                boxShadow: "0 6px 20px #3E587955",
              },
            }}
          >
            Join Room
          </Button>
        </Box>
        <Typography
          variant="body1"
          sx={{ my: 2, color: "#bfb6ac", fontWeight: 600 }}
        >
          or
        </Typography>
        <TextField
          label="Set Password (optional)"
          variant="outlined"
          type={showCreatePassword ? "text" : "password"}
          value={createPassword}
          onChange={e => setCreatePassword(e.target.value)}
          sx={{
            width: "100%",
            bgcolor: "#f5efe7",
            borderRadius: 2,
            mt: 1,
            "& .MuiOutlinedInput-root": {
              bgcolor: "#f5efe7",
              borderRadius: 2,
            },
            "& .MuiInputLabel-root": { color: "#3E5879" },
          }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  onClick={() => setShowCreatePassword((show) => !show)}
                  edge="end"
                >
                  {showCreatePassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          }}
        />
        <Button
          variant="outlined"
          color="secondary"
          startIcon={<AddCircleOutlineOutlinedIcon />}
          onClick={createRoom}
          disabled={!username}
          sx={{
            py: 1.2,
            fontWeight: 700,
            borderRadius: 3,
            fontSize: "1rem",
            letterSpacing: 0.5,
            width: "100%",
            border: "2px solid #3E5879",
            color: "#3E5879",
            background: "#f5efe7",
            boxShadow: "0 2px 6px #21355515",
            textTransform: "none",
            transition: "all 0.2s cubic-bezier(0.4,0,0.2,1)",
            "&:hover": {
              background: "linear-gradient(90deg, #d8c4b6 0%, #3E5879 100%)",
              color: "#fff",
              borderColor: "#3E5879",
              boxShadow: "0 6px 16px #3E587955",
            },
          }}
        >
          Create New Room
        </Button>
      </Paper>
    </Box>
  );
}