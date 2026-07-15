import express from 'express';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { UserDB, MessageDB, GroupDB, initDatabase } from './server/db.js';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import axios from 'axios';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new SocketServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'SUPER_SECRET_CHAT_WORKSPACE_JWT_KEY';

// Setup directories for uploads
const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Serve uploaded files statically
app.use('/uploads', express.static(UPLOADS_DIR));

// Parse large payloads (needed for base64 uploads)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Helper to save a base64 image string as a file and return its URL path
function saveBase64Image(base64Data: string, prefix = 'avatar'): string {
  if (!base64Data || typeof base64Data !== 'string') return '';
  if (!base64Data.startsWith('data:image/')) return base64Data; // Already a URL or non-base64 format

  try {
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return base64Data;

    const mimeType = matches[1];
    const ext = mimeType.split('/')[1] || 'png';
    const dataBuffer = Buffer.from(matches[2], 'base64');
    const uniqueName = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, uniqueName);

    fs.writeFileSync(filePath, dataBuffer);
    return `/uploads/${uniqueName}`;
  } catch (err) {
    console.error('Error saving base64 image:', err);
    return base64Data;
  }
}

// --- Authentication Middleware ---
const authenticateToken = async (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    let user = await UserDB.findById(decoded.id);

    // Support tokens issued before MongoDB migration (local ids) or email-based lookup
    if (!user && decoded.email) {
      user = await UserDB.findOne({ email: decoded.email });
    }
    if (!user && decoded.username) {
      user = await UserDB.findOne({ username: decoded.username });
    }

    if (!user) return res.status(404).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

const DATA_DIR = path.join(process.cwd(), 'data');

// Helper to send verification email
async function sendVerificationEmail(email: string, name: string, token: string) {
  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  const verificationLink = `${appUrl}/api/auth/verify-email?token=${token}`;

  console.log('----------------------------------------------------');
  console.log(`✉️ SIMULATED EMAIL TO: ${email}`);
  console.log(`Hi ${name},`);
  console.log(`Please click the link below to verify your email address:`);
  console.log(`${verificationLink}`);
  console.log('----------------------------------------------------');

  // Real email delivery only. (The old "sandbox" debug endpoint that let
  // anyone fetch the latest verification link without authentication has
  // been removed — verification links must be delivered via real email.)

  // If SMTP is configured, attempt real email delivery
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_PORT === '465',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Workspace Chat" <noreply@chatspace.com>',
        to: email,
        subject: 'Verify your Email Address - Workspace Chat',
        text: `Hi ${name},\n\nPlease click the link below to verify your email address:\n${verificationLink}\n\nBest,\nThe Workspace Chat Team`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px;">
            <h2 style="color: #4F46E5;">Email Verification Required</h2>
            <p>Hi <strong>${name}</strong>,</p>
            <p>Thank you for signing up for Workspace Chat! To activate your account and start collaborating, please verify your email address by clicking the button below:</p>
            <div style="margin: 24px 0; text-align: center;">
              <a href="${verificationLink}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Verify Email Address</a>
            </div>
            <p style="font-size: 12px; color: #666; margin-top: 30px;">If the button doesn't work, copy and paste this link in your browser:</p>
            <p style="font-size: 11px; color: #4F46E5; word-break: break-all;">${verificationLink}</p>
          </div>
        `
      });
      console.log(`✅ Email sent successfully to ${email} via SMTP.`);
    } catch (smtpErr) {
      console.error('❌ Failed to send SMTP email (falling back to console/JSON logging):', smtpErr);
    }
  }
}

// --- REST API Endpoints ---

// Google OAuth: Redirect to Google's authorization server
app.get('/api/auth/google', (req, res) => {
  const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleAuthUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID || '');
  googleAuthUrl.searchParams.set('redirect_uri', `http://localhost:${PORT}/api/auth/google/callback`);
  googleAuthUrl.searchParams.set('response_type', 'code');
  googleAuthUrl.searchParams.set('scope', 'openid email profile');
  googleAuthUrl.searchParams.set('access_type', 'offline');
  res.redirect(googleAuthUrl.toString());
});

// Google OAuth: Callback to handle authorization code
app.get('/api/auth/google/callback', async (req, res) => {
  try {
    const { code } = req.query;

    // Exchange authorization code for tokens
    const tokenResponse = await axios.post('https://oauth2.googleapis.com/token', {
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `http://localhost:${PORT}/api/auth/google/callback`,
      grant_type: 'authorization_code',
    });

    const { id_token, access_token } = tokenResponse.data;

    // Get user info from Google using access token
    const userInfoResponse = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    const { sub, email, name, picture } = userInfoResponse.data;

    // Find or create user in our DB
    let user = await UserDB.findOne({ email });

    if (!user) {
      // Generate a unique username from email or name
      let username = email.split('@')[0] || name.toLowerCase().replace(/\s+/g, '_') || `user_${Date.now()}`;
      let counter = 1;
      let originalUsername = username;
      while (await UserDB.findOne({ username })) {
        username = `${originalUsername}${counter}`;
        counter++;
      }

      user = await UserDB.create({
        name,
        username,
        email,
        password: '', // No password for OAuth users
        avatar: picture || '',
        isVerified: true, // Google accounts are already verified
        verificationToken: '',
      });
    } else {
      // Update user's online status
      user = await UserDB.updateOne(user.id, { isOnline: true, lastSeen: new Date().toISOString() });
    }

    // Generate our JWT token
    const token = jwt.sign({ id: user.id, username: user.username, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    const appBaseUrl = process.env.APP_URL || `http://localhost:${PORT}`;
    const redirectUrl = new URL('/', appBaseUrl);
    redirectUrl.searchParams.set('token', token);
    redirectUrl.searchParams.set('user', JSON.stringify({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      isOnline: true,
      lastSeen: user.lastSeen,
    }));
    res.redirect(redirectUrl.toString());
  } catch (err: any) {
    console.error('Google OAuth error:', err.response?.data || err.message);
    res.redirect('/login?error=oauth_failed');
  }
});

// GitHub OAuth: Redirect to GitHub's authorization server
app.get('/api/auth/github', (req, res) => {
  const githubAuthUrl = new URL('https://github.com/login/oauth/authorize');
  githubAuthUrl.searchParams.set('client_id', process.env.GITHUB_CLIENT_ID || '');
  githubAuthUrl.searchParams.set('redirect_uri', `http://localhost:${PORT}/api/auth/github/callback`);
  githubAuthUrl.searchParams.set('scope', 'user:email');
  res.redirect(githubAuthUrl.toString());
});

// GitHub OAuth: Callback
app.get('/api/auth/github/callback', async (req, res) => {
  try {
    const { code } = req.query;

    // Exchange code for access token
    const tokenResponse = await axios.post(
      'https://github.com/login/oauth/access_token',
      {
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `http://localhost:${PORT}/api/auth/github/callback`,
      },
      { headers: { Accept: 'application/json' } }
    );

    const { access_token } = tokenResponse.data;

    // Get user info from GitHub
    const userInfoResponse = await axios.get('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    // Get user's emails (since GitHub might not return primary email in user info)
    const emailsResponse = await axios.get('https://api.github.com/user/emails', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    const primaryEmail = emailsResponse.data.find((e: any) => e.primary && e.verified)?.email || userInfoResponse.data.email;

    const { id: githubId, login, name, avatar_url } = userInfoResponse.data;

    // Find or create user in DB
    let user = await UserDB.findOne({ email: primaryEmail });

    if (!user) {
      // Generate unique username
      let username = login || name?.toLowerCase().replace(/\s+/g, '_') || `user_${Date.now()}`;
      let counter = 1;
      let originalUsername = username;
      while (await UserDB.findOne({ username })) {
        username = `${originalUsername}${counter}`;
        counter++;
      }

      user = await UserDB.create({
        name: name || login,
        username,
        email: primaryEmail,
        password: '',
        avatar: avatar_url || '',
        isVerified: true,
        verificationToken: '',
      });
    } else {
      user = await UserDB.updateOne(user.id, { isOnline: true, lastSeen: new Date().toISOString() });
    }

    const token = jwt.sign({ id: user.id, username: user.username, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    const appBaseUrl = process.env.APP_URL || `http://localhost:${PORT}`;
    const redirectUrl = new URL('/', appBaseUrl);
    redirectUrl.searchParams.set('token', token);
    redirectUrl.searchParams.set('user', JSON.stringify({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      isOnline: true,
      lastSeen: user.lastSeen,
    }));
    res.redirect(redirectUrl.toString());
  } catch (err: any) {
    console.error('GitHub OAuth error:', err.response?.data || err.message);
    res.redirect('/login?error=oauth_failed');
  }
});

// Auth Register
app.post('/api/auth/register', async (req: any, res: any) => {
  try {
    const { name, username, email, password, avatar } = req.body;

    if (!name || !username || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Check if user already exists
    const existingUserByUsername = await UserDB.findOne({ username });
    if (existingUserByUsername) {
      return res.status(400).json({ error: 'Username is already taken' });
    }

    const existingUserByEmail = await UserDB.findOne({ email });
    if (existingUserByEmail) {
      return res.status(400).json({ error: 'Email is already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const savedAvatar = avatar ? saveBase64Image(avatar, 'avatar') : '';
    const verificationToken = crypto.randomBytes(32).toString('hex');

    // Save user as unverified
    const newUser = await UserDB.create({
      name,
      username,
      email,
      password: hashedPassword,
      avatar: savedAvatar,
      isVerified: false,
      verificationToken
    });

    // Send the verification email (real SMTP if configured, always logged to console/simulated file)
    await sendVerificationEmail(newUser.email, newUser.name, verificationToken);

    res.status(201).json({
      success: true,
      message: 'Registration successful! A verification email has been sent to your email address. Please click the link in the email to activate your account.',
      email: newUser.email
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Verify Email Address Endpoint
app.get('/api/auth/verify-email', async (req: any, res: any) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h2 style="color: #DC2626;">Verification Token Missing</h2>
          <p>Please use the full verification link sent to your email.</p>
        </div>
      `);
    }

    const user = await UserDB.findOne({ verificationToken: token });
    if (!user) {
      return res.status(400).send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px; max-width: 500px; margin: 100px auto; border: 1px solid #fee2e2; border-radius: 12px; background-color: #fef2f2;">
          <h2 style="color: #DC2626; font-size: 24px;">Invalid or Expired Link</h2>
          <p style="color: #7F1D1D; margin-top: 10px; margin-bottom: 30px;">The verification link is invalid, has expired, or the account is already verified.</p>
          <a href="/login" style="background-color: #EF4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Go to Login</a>
        </div>
      `);
    }

    // Verify user and clear token
    await UserDB.updateOne(user.id, {
      isVerified: true,
      verificationToken: ''
    });

    // Success webpage
    res.send(`
      <div style="font-family: sans-serif; text-align: center; padding: 50px; max-width: 500px; margin: 100px auto; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
        <h2 style="color: #10B981; font-size: 24px;">✓ Email Verified Successfully!</h2>
        <p style="color: #4A5568; margin-top: 10px; margin-bottom: 30px;">Your workspace account has been verified and activated. You can now close this tab and log in!</p>
        <a href="/login?verified=true" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Proceed to Log In</a>
      </div>
    `);
  } catch (err) {
    console.error('Verify email error:', err);
    res.status(500).send('<h1>Internal Server Error</h1>');
  }
});

// Auth Login
app.post('/api/auth/login', async (req: any, res: any) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await UserDB.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: 'No account exists with this email address. Please sign up first.', accountNotFound: true });
    }

    // If user is an OAuth user, they don't have a password
    if (!user.password) {
      return res.status(400).json({ error: 'This account uses social sign-in. Please continue with Google or GitHub instead.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Incorrect password. Please try again.' });
    }

    // Check if the user is verified
    if (user.isVerified === false) {
      return res.status(403).json({
        error: 'Please verify your email address to log in. We have sent a verification link to your email.',
        unverified: true,
        email: user.email
      });
    }

    // Update status to online
    const updatedUser = await UserDB.updateOne(user.id, { isOnline: true, lastSeen: new Date().toISOString() });

    // Generate JWT
    const token = jwt.sign({ id: user.id, username: user.username, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    // Notify other users about status change
    io.emit('user_status_changed', { userId: user.id, isOnline: true });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        isOnline: true,
        lastSeen: user.lastSeen
      }
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Get Current User (Me)
app.get('/api/auth/me', authenticateToken, async (req: any, res: any) => {
  res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      username: req.user.username,
      email: req.user.email,
      avatar: req.user.avatar,
      isOnline: req.user.isOnline,
      lastSeen: req.user.lastSeen
    }
  });
});

// Search and List Users (Workspace directory)
app.get('/api/users', authenticateToken, async (req: any, res: any) => {
  try {
    const { search } = req.query;
    let allUsers = await UserDB.find();
    
    // Filter out current user
    allUsers = allUsers.filter(u => u.id !== req.user.id);

    if (search) {
      const q = (search as string).toLowerCase();
      allUsers = allUsers.filter(u => 
        u.name.toLowerCase().includes(q) || 
        u.username.toLowerCase().includes(q) || 
        u.email.toLowerCase().includes(q)
      );
    }

    res.json(allUsers.map(u => ({
      id: u.id,
      name: u.name,
      username: u.username,
      email: u.email,
      avatar: u.avatar,
      isOnline: u.isOnline,
      lastSeen: u.lastSeen
    })));
  } catch (err) {
    res.status(500).json({ error: 'Error fetching users' });
  }
});

// Get recent chat sessions list
app.get('/api/chats', authenticateToken, async (req: any, res: any) => {
  try {
    const currentUserId = req.user.id;
    const users = await UserDB.find();
    const groups = await GroupDB.find({ memberId: currentUserId });
    const allMessages = await MessageDB.find();

    const sessionsMap = new Map<string, any>();

    // 1. Process Private Messages
    const privateMessages = allMessages.filter(m => m.senderId === currentUserId || m.receiverId === currentUserId);
    
    for (const msg of privateMessages) {
      const partnerId = msg.senderId === currentUserId ? msg.receiverId! : msg.senderId;
      const partner = users.find(u => u.id === partnerId);
      if (!partner) continue;

      const existing = sessionsMap.get(partnerId);
      if (!existing || new Date(msg.createdAt) > new Date(existing.lastMessage.createdAt)) {
        sessionsMap.set(partnerId, {
          id: partnerId,
          type: 'private',
          name: partner.name,
          avatar: partner.avatar,
          isOnline: partner.isOnline,
          unreadCount: 0, // calculated below
          lastMessage: msg
        });
      }
    }

    // 2. Process Group Messages
    for (const group of groups) {
      const groupMsgs = allMessages.filter(m => m.groupId === group.id);
      const lastMsg = groupMsgs.length > 0 ? groupMsgs[groupMsgs.length - 1] : undefined;

      sessionsMap.set(group.id, {
        id: group.id,
        type: 'group',
        name: group.name,
        avatar: group.avatar,
        isOnline: false,
        unreadCount: 0, // calculated below
        lastMessage: lastMsg || {
          id: `init-${group.id}`,
          senderId: group.creatorId,
          content: 'Group created',
          createdAt: group.createdAt,
          type: 'text',
          seen: true,
          delivered: true
        }
      });
    }

    // Calculate real unread counts
    for (const [sessionId, session] of sessionsMap.entries()) {
      if (session.type === 'private') {
        const unreads = allMessages.filter(m => m.senderId === sessionId && m.receiverId === currentUserId && !m.seen);
        session.unreadCount = unreads.length;
      } else {
        // Group unread - simple heuristic: if they are in the group, we could keep track of a lastRead, or just return 0 for simplicity. Let's count unread messages that the user didn't send.
        const unreads = allMessages.filter(m => m.groupId === sessionId && m.senderId !== currentUserId && !m.seen);
        session.unreadCount = unreads.length;
      }
    }

    // Convert map to sorted array
    const sessions = Array.from(sessionsMap.values()).sort((a, b) => {
      const dateA = new Date(a.lastMessage.createdAt).getTime();
      const dateB = new Date(b.lastMessage.createdAt).getTime();
      return dateB - dateA;
    });

    res.json(sessions);
  } catch (err: any) {
    console.error('Error fetching chat sessions:', err);
    res.status(500).json({ error: 'Server error fetching sessions' });
  }
});

// Get Message History for a specific chat
app.get('/api/messages', authenticateToken, async (req: any, res: any) => {
  try {
    let { receiverId, groupId } = req.query;
    const currentUserId = req.user.id;

    if (receiverId === 'undefined' || receiverId === 'null') receiverId = undefined;
    if (groupId === 'undefined' || groupId === 'null') groupId = undefined;

    if (!receiverId && !groupId) {
      return res.status(400).json({ error: 'Either receiverId or groupId must be specified' });
    }

    let messages = [];
    if (groupId) {
      messages = await MessageDB.find({ groupId });
    } else {
      messages = await MessageDB.find({ senderId: currentUserId, receiverId });
    }

    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching message history' });
  }
});

// Create Group Chat
app.post('/api/groups', authenticateToken, async (req: any, res: any) => {
  try {
    const { name, description, avatar, members } = req.body;
    if (!name || !members || !Array.isArray(members)) {
      return res.status(400).json({ error: 'Name and members array are required' });
    }

    // Ensure creator is in members
    const groupMembers = Array.from(new Set([...members, req.user.id]));

    const newGroup = await GroupDB.create({
      name,
      description: description || '',
      avatar: avatar || '',
      creatorId: req.user.id,
      members: groupMembers
    });

    // Notify all online group members via websocket
    groupMembers.forEach(memberId => {
      io.to(`user:${memberId}`).emit('group_created', newGroup);
    });

    res.status(201).json(newGroup);
  } catch (err) {
    res.status(500).json({ error: 'Error creating group' });
  }
});

// Update Group Members (Add/Remove)
app.post('/api/groups/:id/members', authenticateToken, async (req: any, res: any) => {
  try {
    const groupId = req.params.id;
    const { members } = req.body; // updated members list
    
    if (!members || !Array.isArray(members)) {
      return res.status(400).json({ error: 'Members array is required' });
    }

    const group = await GroupDB.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Check if requester is authorized (creator of the group)
    if (group.creatorId !== req.user.id) {
      return res.status(403).json({ error: 'Only the group creator can modify members' });
    }

    const updatedGroup = await GroupDB.updateOne(groupId, { members });

    // Notify previous and current members about the group updates
    const unionMembers = Array.from(new Set([...group.members, ...members]));
    unionMembers.forEach(mId => {
      io.to(`user:${mId}`).emit('group_updated', updatedGroup);
    });

    res.json(updatedGroup);
  } catch (err) {
    res.status(500).json({ error: 'Error updating group members' });
  }
});

// Update User Profile
app.post('/api/profile/update', authenticateToken, async (req: any, res: any) => {
  try {
    const { name, username, avatar } = req.body;
    const updatePayload: any = {};

    if (name) updatePayload.name = name;
    if (username) {
      // Ensure unique username
      const existing = await UserDB.findOne({ username });
      if (existing && existing.id !== req.user.id) {
        return res.status(400).json({ error: 'Username is already taken' });
      }
      updatePayload.username = username;
    }
    if (avatar !== undefined) {
      updatePayload.avatar = avatar ? saveBase64Image(avatar, 'avatar') : '';
    }

    const updatedUser = await UserDB.updateOne(req.user.id, updatePayload);

    // Broadcast update
    io.emit('user_profile_updated', {
      userId: req.user.id,
      name: updatedUser.name,
      username: updatedUser.username,
      avatar: updatedUser.avatar
    });

    res.json({
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        username: updatedUser.username,
        email: updatedUser.email,
        avatar: updatedUser.avatar,
        isOnline: updatedUser.isOnline,
        lastSeen: updatedUser.lastSeen
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error updating profile' });
  }
});

// Base64 file / avatar upload API
app.post('/api/upload', authenticateToken, async (req: any, res: any) => {
  try {
    const { filename, base64Data } = req.body;
    if (!filename || !base64Data) {
      return res.status(400).json({ error: 'Filename and base64Data are required' });
    }

    // Clean base64 prefix
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    let dataBuffer = Buffer.from(base64Data, 'base64');
    if (matches && matches.length === 3) {
      dataBuffer = Buffer.from(matches[2], 'base64');
    }

    // Generate unique name
    const ext = path.extname(filename) || '.png';
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}${ext}`;
    const filePath = path.join(UPLOADS_DIR, uniqueName);

    fs.writeFileSync(filePath, dataBuffer);

    const relativeUrl = `/uploads/${uniqueName}`;
    res.json({ url: relativeUrl });
  } catch (err: any) {
    console.error('File write error:', err);
    res.status(500).json({ error: 'Failed to upload attachment' });
  }
});

// --- Socket.io Real-Time Event Engine ---

const activeSockets = new Map<string, string>(); // socketId -> userId

function userHasActiveSocket(userId: string): boolean {
  for (const activeUserId of activeSockets.values()) {
    if (activeUserId === userId) return true;
  }
  return false;
}

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Register user status and join active user-specific room
  socket.on('register_user', async (userId) => {
    if (!userId) return;
    activeSockets.set(socket.id, userId);
    socket.join(`user:${userId}`);

    const user = await UserDB.findById(userId);
    if (user && !user.isOnline) {
      await UserDB.updateOne(userId, { isOnline: true, lastSeen: new Date().toISOString() });
      io.emit('user_status_changed', { userId, isOnline: true });
    }
    console.log(`User registered: ${userId} on socket ${socket.id}`);
  });

  // Join a conversation room (groups or other users)
  socket.on('join_chat', (chatId) => {
    socket.join(`chat:${chatId}`);
    console.log(`Socket ${socket.id} joined chat room: chat:${chatId}`);
  });

  // Leaving a chat room
  socket.on('leave_chat', (chatId) => {
    socket.leave(`chat:${chatId}`);
    console.log(`Socket ${socket.id} left chat room: chat:${chatId}`);
  });

  // Direct send message
  socket.on('send_message', async (data: {
    senderId: string;
    receiverId?: string;
    groupId?: string;
    content: string;
    type?: 'text' | 'image' | 'file';
    attachmentUrl?: string;
  }) => {
    try {
      const { senderId, receiverId, groupId, content, type, attachmentUrl } = data;

      // Save message
      const savedMsg = await MessageDB.create({
        senderId,
        receiverId,
        groupId,
        content,
        type: type || 'text',
        attachmentUrl: attachmentUrl || '',
        seen: false,
        delivered: true
      });

      if (groupId) {
        // Group broadcast: send to room chat:groupId
        io.to(`chat:${groupId}`).emit('receive_message', savedMsg);
        
        // Also notify members to update recent list (for sidebar state)
        const group = await GroupDB.findById(groupId);
        if (group && group.members) {
          group.members.forEach((mId: string) => {
            io.to(`user:${mId}`).emit('new_incoming_activity', {
              sessionId: groupId,
              type: 'group',
              message: savedMsg
            });
          });
        }
      } else if (receiverId) {
        // Private messaging: send to recipient's personal room AND sender's personal room
        io.to(`user:${receiverId}`).emit('receive_message', savedMsg);
        io.to(`user:${senderId}`).emit('receive_message', savedMsg);

        // Also emit activity updates to both sidebars
        io.to(`user:${receiverId}`).emit('new_incoming_activity', {
          sessionId: senderId,
          type: 'private',
          message: savedMsg
        });
        io.to(`user:${senderId}`).emit('new_incoming_activity', {
          sessionId: receiverId,
          type: 'private',
          message: savedMsg
        });
      }
    } catch (err) {
      console.error('Socket send_message error:', err);
    }
  });

  // Typing indicator
  socket.on('typing', (data: { senderId: string; receiverId?: string; groupId?: string; senderName: string }) => {
    if (data.groupId) {
      socket.to(`chat:${data.groupId}`).emit('user_typing', data);
    } else if (data.receiverId) {
      io.to(`user:${data.receiverId}`).emit('user_typing', data);
    }
  });

  socket.on('stop_typing', (data: { senderId: string; receiverId?: string; groupId?: string }) => {
    if (data.groupId) {
      socket.to(`chat:${data.groupId}`).emit('user_stop_typing', data);
    } else if (data.receiverId) {
      io.to(`user:${data.receiverId}`).emit('user_stop_typing', data);
    }
  });

  // Mark conversations as seen
  socket.on('mark_seen', async (data: { senderId: string; receiverId?: string; groupId?: string }) => {
    const { senderId, receiverId, groupId } = data;
    try {
      if (groupId) {
        // Mark all group messages as seen (seen count or seen status update)
        await MessageDB.updateMany({ groupId, senderId: { $ne: senderId } }, { seen: true });
        socket.to(`chat:${groupId}`).emit('conversation_seen', { groupId, seenBy: senderId });
      } else if (receiverId) {
        // Mark private messages received by current user (senderId) from partner (receiverId) as seen
        await MessageDB.updateMany({ senderId: receiverId, receiverId: senderId, seen: false }, { seen: true });
        io.to(`user:${receiverId}`).emit('conversation_seen', { senderId, receiverId });
      }
    } catch (err) {
      console.error('Error marking seen:', err);
    }
  });

  // Disconnection handler
  socket.on('disconnect', async () => {
    const userId = activeSockets.get(socket.id);
    if (userId) {
      activeSockets.delete(socket.id);

      if (!userHasActiveSocket(userId)) {
        await UserDB.updateOne(userId, { isOnline: false, lastSeen: new Date().toISOString() });
        io.emit('user_status_changed', { userId, isOnline: false });
      }
      console.log(`User offline: ${userId} (socket disconnected)`);
    }
  });
});

// --- Frontend Client Mounting (Vite Middleware) ---

async function startServer() {
  await initDatabase();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        watch: { ignored: [path.join(process.cwd(), 'data/**')] },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Full-Stack Chat Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();