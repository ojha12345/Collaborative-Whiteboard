# Collaborative Whiteboard with Real-Time Drawing

A modern, real-time collaborative whiteboard application that enables multiple users to draw, write, and share ideas together live in the browser. Built for seamless collaboration with intuitive drawing tools, undo/redo support, and user management features.

---

## Project Description

This project is a full-stack web application where users can create or join rooms and collaborate on a shared canvas in real time. Whether it's for brainstorming, teaching, or group planning, this whiteboard provides a smooth and interactive experience. Users can use various drawing tools, shapes, text, and manage participant permissions.

---

## Features

- **Real-time Collaboration:** See everyone’s changes instantly on the board.
- **Drawing Tools:** Freehand pen, eraser, rectangles, circles, and text insertion.
- **Undo & Redo:** Revert or reapply changes easily.
- **Export as PNG:** Download your whiteboard as an image.
- **Room-based Sessions:** Create or join rooms with unique codes.
- **User Management:** See who’s online and manage drawing permissions (owner can allow/revoke).
- **Responsive UI:** Works well on desktops and tablets.
- **Beautiful Design:** Clean, modern, and intuitive user interface.

---

## Tech Stack

- **Frontend:** React, Material-UI, Socket.io-client
- **Backend:** Node.js, Express.js, Socket.io
---

##  Setup Instructions (Running Locally)

### 1. Clone the repository

```bash
git clone https://github.com/your-username/Collaborative-whiteboard-with-real-time-drawing.git
cd Collaborative-whiteboard-with-real-time-drawing
```

### 2. Install dependencies

#### Backend
```bash
cd backend
npm install
```

#### Frontend
```bash
cd ../frontend
npm install
```

### 3. Start the applications

#### Backend (default port 4000)
```bash
npm start
```

#### Frontend (default port 3000)
```bash
# Open a new terminal window
cd ../frontend
npm start
```

**Note:**  
- By default, the frontend expects the backend to run at `http://localhost:4000`.  
- For production, update the backend URL in the frontend code to your deployed backend endpoint.

---

## Usage
1. Open your browser and navigate to `http://localhost:4000`.
2. Create a new room or join an existing one using a room code.
3. Start drawing and collaborating with others in real time!
4. Use the toolbar to select drawing tools, undo/redo actions, and export the board as an image.
5. Enjoy seamless collaboration!
---
## Contributing
Contributions are welcome! Please fork the repository and create a pull request with your changes. For major changes, please open an issue first to discuss what you would like to change.
---