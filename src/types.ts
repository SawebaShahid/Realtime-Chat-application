export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar?: string;
  isOnline: boolean;
  lastSeen?: string;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId?: string; // Set for private chat
  groupId?: string;    // Set for group chat
  content: string;
  type: 'text' | 'image' | 'file';
  attachmentUrl?: string;
  createdAt: string;
  seen: boolean;
  delivered: boolean;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  avatar?: string;
  creatorId: string;
  members: string[]; // List of user IDs
  createdAt: string;
}

export interface ChatSession {
  id: string; // receiverId for private, groupId for group
  type: 'private' | 'group';
  name: string;
  avatar?: string;
  isOnline?: boolean;
  unreadCount: number;
  lastMessage?: Message;
}
