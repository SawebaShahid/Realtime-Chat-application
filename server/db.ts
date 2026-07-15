import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial empty DB structure
interface LocalDBStructure {
  users: any[];
  messages: any[];
  groups: any[];
}

const initialData: LocalDBStructure = {
  users: [],
  messages: [],
  groups: []
};

// Initialize DB file if not exists
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
}

// Read database from file
function readLocalDB(): LocalDBStructure {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading local JSON DB, resetting:', err);
    return initialData;
  }
}

// Write database to file
function writeLocalDB(data: LocalDBStructure) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error writing local JSON DB:', err);
  }
}

// MongoDB Connection State
let useMongoDB = false;

async function migrateLocalDataToMongoDB() {
  const local = readLocalDB();
  let migratedUsers = 0;

  for (const user of local.users) {
    const existing = await MongoUser.findOne({ email: user.email.toLowerCase() });
    if (existing) continue;

    await MongoUser.create({
      name: user.name,
      username: user.username,
      email: user.email,
      password: user.password || '',
      avatar: user.avatar || '',
      isOnline: false,
      lastSeen: user.lastSeen ? new Date(user.lastSeen) : new Date(),
      isVerified: user.isVerified ?? false,
      verificationToken: user.verificationToken || '',
    });
    migratedUsers++;
  }

  const mongoGroupCount = await MongoGroup.countDocuments();
  if (mongoGroupCount === 0) {
    for (const group of local.groups) {
      await MongoGroup.create({
        name: group.name,
        description: group.description || '',
        avatar: group.avatar || '',
        creatorId: group.creatorId,
        members: group.members || [],
      });
    }
  }

  const mongoMessageCount = await MongoMessage.countDocuments();
  if (mongoMessageCount === 0) {
    for (const message of local.messages) {
      await MongoMessage.create({
        senderId: message.senderId,
        receiverId: message.receiverId,
        groupId: message.groupId,
        content: message.content,
        type: message.type || 'text',
        attachmentUrl: message.attachmentUrl || '',
        seen: message.seen ?? false,
        delivered: message.delivered ?? true,
        createdAt: message.createdAt ? new Date(message.createdAt) : new Date(),
      });
    }
  }

  if (migratedUsers > 0) {
    console.log(`📦 Migrated ${migratedUsers} user(s) from local db.json into MongoDB.`);
  }
}

export async function initDatabase(): Promise<void> {
  if (!process.env.MONGODB_URI) {
    console.log('ℹ️ No MONGODB_URI provided. Running on local file DB persistence.');
    return;
  }

  console.log('MONGODB_URI found. Attempting to connect...');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    useMongoDB = true;
    console.log('✅ Connected to MongoDB successfully.');
    await migrateLocalDataToMongoDB();
  } catch (err: any) {
    useMongoDB = false;
    console.error('❌ MongoDB connection failed. Falling back to local file DB.', err.message);
  }
}

export function isUsingMongoDB(): boolean {
  return useMongoDB;
}

// Mongoose Schemas (for real MongoDB)
const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, default: '' },
  avatar: { type: String, default: '' },
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date, default: Date.now },
  isVerified: { type: Boolean, default: false },
  verificationToken: { type: String, default: '' }
}, { timestamps: true });

const MessageSchema = new mongoose.Schema({
  senderId: { type: String, required: true },
  receiverId: { type: String },
  groupId: { type: String },
  content: { type: String, required: true },
  type: { type: String, enum: ['text', 'image', 'file'], default: 'text' },
  attachmentUrl: { type: String, default: '' },
  seen: { type: Boolean, default: false },
  delivered: { type: Boolean, default: false }
}, { timestamps: true });

const GroupSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  avatar: { type: String, default: '' },
  creatorId: { type: String, required: true },
  members: [{ type: String }],
}, { timestamps: true });

// Check if models exist before creating them to avoid compilation errors
const MongoUser = mongoose.models.User || mongoose.model('User', UserSchema);
const MongoMessage = mongoose.models.Message || mongoose.model('Message', MessageSchema);
const MongoGroup = mongoose.models.Group || mongoose.model('Group', GroupSchema);

// DB interface API
export const UserDB = {
  async find() {
    if (useMongoDB) {
      const users = await MongoUser.find();
      return users.map(u => ({
        id: u._id.toString(),
        name: u.name,
        username: u.username,
        email: u.email,
        avatar: u.avatar,
        isOnline: u.isOnline,
        lastSeen: u.lastSeen,
        password: u.password,
        isVerified: u.isVerified,
        verificationToken: u.verificationToken
      }));
    } else {
      const db = readLocalDB();
      return db.users;
    }
  },

  async findOne(filter: { username?: string; email?: string; id?: string; verificationToken?: string }) {
    if (useMongoDB) {
      const q: any = {};
      if (filter.username) q.username = filter.username;
      if (filter.email) q.email = filter.email;
      if (filter.verificationToken) q.verificationToken = filter.verificationToken;
      if (filter.id) {
        if (mongoose.Types.ObjectId.isValid(filter.id)) {
          q._id = filter.id;
        } else {
          return null;
        }
      }
      const u = await MongoUser.findOne(q);
      if (!u) return null;
      return {
        id: u._id.toString(),
        name: u.name,
        username: u.username,
        email: u.email,
        avatar: u.avatar,
        isOnline: u.isOnline,
        lastSeen: u.lastSeen,
        password: u.password,
        isVerified: u.isVerified,
        verificationToken: u.verificationToken
      };
    } else {
      const db = readLocalDB();
      return db.users.find(u => {
        if (filter.id && u.id === filter.id) return true;
        if (filter.username && u.username.toLowerCase() === filter.username.toLowerCase()) return true;
        if (filter.email && u.email.toLowerCase() === filter.email.toLowerCase()) return true;
        if (filter.verificationToken && u.verificationToken === filter.verificationToken) return true;
        return false;
      }) || null;
    }
  },

  async findById(id: string) {
    return this.findOne({ id });
  },

  async create(userData: any) {
    if (useMongoDB) {
      const u = await MongoUser.create({
        isVerified: false,
        verificationToken: '',
        ...userData
      });
      return {
        id: u._id.toString(),
        name: u.name,
        username: u.username,
        email: u.email,
        avatar: u.avatar,
        isOnline: u.isOnline,
        lastSeen: u.lastSeen,
        password: u.password,
        isVerified: u.isVerified,
        verificationToken: u.verificationToken
      };
    } else {
      const db = readLocalDB();
      const newUser = {
        id: Math.random().toString(36).substring(2, 15),
        isOnline: false,
        lastSeen: new Date().toISOString(),
        avatar: '',
        isVerified: false,
        verificationToken: '',
        ...userData
      };
      db.users.push(newUser);
      writeLocalDB(db);
      return newUser;
    }
  },

  async updateOne(id: string, updateData: any) {
    if (useMongoDB) {
      await MongoUser.updateOne({ _id: id }, { $set: updateData });
      return this.findById(id);
    } else {
      const db = readLocalDB();
      const idx = db.users.findIndex(u => u.id === id);
      if (idx !== -1) {
        db.users[idx] = { ...db.users[idx], ...updateData };
        writeLocalDB(db);
        return db.users[idx];
      }
      return null;
    }
  }
};

export const MessageDB = {
  async find(filter: { senderId?: string; receiverId?: string; groupId?: string } = {}) {
    if (useMongoDB) {
      const q: any = {};
      if (filter.groupId) {
        q.groupId = filter.groupId;
      } else if (filter.senderId && filter.receiverId) {
        // Find private messages between the two users
        q.$or = [
          { senderId: filter.senderId, receiverId: filter.receiverId },
          { senderId: filter.receiverId, receiverId: filter.senderId }
        ];
      }
      const msgs = await MongoMessage.find(q).sort({ createdAt: 1 });
      return msgs.map(m => ({
        id: m._id.toString(),
        senderId: m.senderId,
        receiverId: m.receiverId,
        groupId: m.groupId,
        content: m.content,
        type: m.type,
        attachmentUrl: m.attachmentUrl,
        createdAt: m.createdAt.toISOString(),
        seen: m.seen,
        delivered: m.delivered
      }));
    } else {
      const db = readLocalDB();
      let msgs = db.messages;
      if (filter.groupId) {
        msgs = msgs.filter(m => m.groupId === filter.groupId);
      } else if (filter.senderId && filter.receiverId) {
        msgs = msgs.filter(m =>
          (m.senderId === filter.senderId && m.receiverId === filter.receiverId) ||
          (m.senderId === filter.receiverId && m.receiverId === filter.senderId)
        );
      }
      return msgs;
    }
  },

  async create(msgData: any) {
    if (useMongoDB) {
      const m = await MongoMessage.create(msgData);
      return {
        id: m._id.toString(),
        senderId: m.senderId,
        receiverId: m.receiverId,
        groupId: m.groupId,
        content: m.content,
        type: m.type,
        attachmentUrl: m.attachmentUrl,
        createdAt: m.createdAt.toISOString(),
        seen: m.seen,
        delivered: m.delivered
      };
    } else {
      const db = readLocalDB();
      const newMsg = {
        id: Math.random().toString(36).substring(2, 15),
        createdAt: new Date().toISOString(),
        seen: false,
        delivered: true,
        type: 'text',
        attachmentUrl: '',
        ...msgData
      };
      db.messages.push(newMsg);
      writeLocalDB(db);
      return newMsg;
    }
  },

  async updateMany(filter: any, updateData: any) {
    if (useMongoDB) {
      await MongoMessage.updateMany(filter, { $set: updateData });
    } else {
      const db = readLocalDB();
      db.messages = db.messages.map(m => {
        let match = true;
        for (const k in filter) {
          if (m[k] !== filter[k]) {
            match = false;
            break;
          }
        }
        if (match) {
          return { ...m, ...updateData };
        }
        return m;
      });
      writeLocalDB(db);
    }
  }
};

export const GroupDB = {
  async find(filter: { memberId?: string } = {}) {
    if (useMongoDB) {
      const q: any = {};
      if (filter.memberId) {
        q.members = filter.memberId;
      }
      const groups = await MongoGroup.find(q);
      return groups.map(g => ({
        id: g._id.toString(),
        name: g.name,
        description: g.description,
        avatar: g.avatar,
        creatorId: g.creatorId,
        members: g.members,
        createdAt: g.createdAt.toISOString()
      }));
    } else {
      const db = readLocalDB();
      let groups = db.groups;
      if (filter.memberId) {
        groups = groups.filter(g => g.members && g.members.includes(filter.memberId));
      }
      return groups;
    }
  },

  async findById(id: string) {
    if (useMongoDB) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const g = await MongoGroup.findOne({ _id: id } as any);
      if (!g) return null;
      return {
        id: g._id.toString(),
        name: g.name,
        description: g.description,
        avatar: g.avatar,
        creatorId: g.creatorId,
        members: g.members,
        createdAt: g.createdAt.toISOString()
      };
    } else {
      const db = readLocalDB();
      return db.groups.find(g => g.id === id) || null;
    }
  },

  async create(groupData: any) {
    if (useMongoDB) {
      const g = await MongoGroup.create(groupData);
      return {
        id: g._id.toString(),
        name: g.name,
        description: g.description,
        avatar: g.avatar,
        creatorId: g.creatorId,
        members: g.members,
        createdAt: g.createdAt.toISOString()
      };
    } else {
      const db = readLocalDB();
      const newGroup = {
        id: Math.random().toString(36).substring(2, 15),
        createdAt: new Date().toISOString(),
        description: '',
        avatar: '',
        members: [],
        ...groupData
      };
      db.groups.push(newGroup);
      writeLocalDB(db);
      return newGroup;
    }
  },

  async updateOne(id: string, updateData: any) {
    if (useMongoDB) {
      await MongoGroup.updateOne({ _id: id }, { $set: updateData });
      return this.findById(id);
    } else {
      const db = readLocalDB();
      const idx = db.groups.findIndex(g => g.id === id);
      if (idx !== -1) {
        db.groups[idx] = { ...db.groups[idx], ...updateData };
        writeLocalDB(db);
        return db.groups[idx];
      }
      return null;
    }
  }
};
