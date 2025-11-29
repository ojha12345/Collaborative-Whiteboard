import React from "react";
import { BrowserRouter as Router, Routes, Route, Link, useParams } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import Room from "./pages/Room";
import Whiteboard from "./pages/Whiteboard";
import './App.css';

// Helper for /whiteboard/:roomCode to pass the param as prop
function WhiteboardRoom() {
  const { roomCode } = useParams();
  return <Whiteboard roomCode={roomCode} />;
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route
          path="/"
          element={
            <Box className="candy-board-welcome-box" sx={{
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    width: "100vw",
    height: "100vh",
    bgcolor: "#f5efe7"
  }}>
              <Typography variant="h3" className="candy-board-title" gutterBottom>
                Welcome to the C4ndY-Board The Collaborative Whiteboard
              </Typography>
              <Button
                variant="contained"
                component={Link}
                to="/room"
                className="candy-board-main-btn"
              >
                Go to Whiteboard
              </Button>
            </Box>
          }
        />
        <Route path="/room" element={<Room />} />
        <Route path="/whiteboard/:roomCode" element={<WhiteboardRoom />} />
      </Routes>
    </Router>
  );
}