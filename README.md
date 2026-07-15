# 💬 ConvoSpace – Real-Time Chat Application

ConvoSpace is a modern full-stack real-time chat application that enables users to communicate instantly through private and group conversations. Built with React, Node.js, Express, MongoDB, and Socket.io, it provides a seamless messaging experience with secure authentication, real-time updates, and a clean responsive interface.

---

## 🚀 Features

### 🔐 Authentication
- User Registration
- Secure Login
- JWT Authentication
- Password Hashing using bcrypt
- Protected Routes

### 💬 Chat Features
- One-to-One Private Chat
- Group Chat
- Create New Groups
- Add & Remove Group Members
- Real-Time Messaging using Socket.io
- Chat History Stored in MongoDB
- Typing Indicator
- Online / Offline Status
- Seen & Delivered Message Status

### 👤 User Features
- User Profiles
- Upload Profile Picture
- Edit Profile
- Search Users
- Search Chats

### 🎨 User Interface
- Modern Workspace-Inspired Design
- Responsive Layout
- Mobile-Friendly Interface
- Clean Sidebar Navigation
- Beautiful Chat Interface
- Smooth Animations
- Professional Color Palette

---

## 🛠️ Tech Stack

### Frontend
- React (Vite)
- React Router DOM
- Tailwind CSS
- Axios
- Socket.io Client
- Framer Motion
- React Icons

### Backend
- Node.js
- Express.js
- Socket.io
- MongoDB
- Mongoose
- JWT
- bcrypt
- Nodemailer (Optional)

---

## 📂 Project Structure

```
ConvoSpace/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── layouts/
│   ├── hooks/
│   ├── services/
│   ├── context/
│   ├── utils/
│   └── assets/
│
├── server/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── socket/
│   ├── config/
│   └── utils/
│
├── public/
├── package.json
└── README.md
```

---

## ⚙️ Installation

### Clone Repository

```bash
git clone https://github.com/yourusername/convospace.git

cd convospace
```

### Install Dependencies

```bash
npm install
```

### Configure Environment Variables

Create a `.env` file in the project root.

```env
PORT=5000

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_secret_key

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=ConvoSpace <your_email@gmail.com>
```

---

## ▶️ Run the Project

Development Mode

```bash
npm run dev
```

Production Build

```bash
npm run build
```

Start Production Server

```bash
npm start
```

---

## 🗄️ Database

MongoDB Collections

- Users
- Messages
- Groups
- Group Members

---

## 🔄 Real-Time Communication

Socket.io is used to provide real-time functionality including:

- Instant Messaging
- Online/Offline Presence
- Typing Indicator
- Group Communication
- Message Delivery
- Seen Status

---

## 📱 Responsive Design

The application is fully responsive and optimized for:

- Desktop
- Laptop
- Tablet
- Mobile Devices

---

## 🔒 Security

- JWT Authentication
- Password Hashing with bcrypt
- Protected API Routes
- Secure MongoDB Connection
- Environment Variables for Sensitive Data

---

## 🎯 Future Improvements

- Voice Calling
- Video Calling
- File Sharing
- Emoji Reactions
- Message Editing
- Message Deletion
- Push Notifications
- End-to-End Encryption
- Dark Mode
- Message Pinning

---

## 📸 Screenshots

> Add screenshots of your application here after development.

- Login Page
- Register Page
- Chat Dashboard
- Group Chat
- User Profile
- Mobile View

---

## 👨‍💻 Developed By

**Saweba Shahid**

BS Computer Science  
FAST National University of Computer & Emerging Sciences

---

## 📄 License

This project is developed for educational purposes and portfolio demonstration.

---

## ⭐ Acknowledgements

Special thanks to the open-source community and the developers behind:

- React
- Node.js
- Express
- MongoDB
- Socket.io
- Tailwind CSS
- Vite

---

## 🌟 Contributing

Contributions, suggestions, and improvements are always welcome.

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to your branch
5. Open a Pull Request

---

## 📧 Contact

For questions or collaboration opportunities, feel free to reach out.

GitHub: https://github.com/yourusername

Email: your_email@example.com