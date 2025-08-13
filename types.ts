export type SocialPlatform = 'Instagram' | 'Facebook' | 'TikTok' | 'X';
export type PlanName = 'Starter' | 'Pro' | 'Business';

export interface UserProfile {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
    plan: PlanName | 'trial';
    trialEnds: number; // Use timestamp for Firestore
    subscriptionStatus: 'active' | 'trialing' | 'expired';
}

export interface BrandProfile {
  name: string;
  audience: string;
  tone: string;
  product: string;
  keywords: string;
}

export interface CampaignIdea {
  title: string;
  concept: string;
  platforms: SocialPlatform[];
  formats: string[];
}

export interface Post {
  id: string;
  platform: SocialPlatform;
  caption: string;
  imageUrl: string; // Used for image posts, or as a thumbnail for video posts
  videoUrl?: string; // URL for the generated video
  type: 'image' | 'video';
  imagePrompt: string;
  scheduledAt: number; // Use timestamp for Firestore
  status: 'Scheduled' | 'Posted' | 'Error';
}

export interface Plan {
    name: PlanName;
    price: string;
    features: string[];
    isFeatured: boolean;
}

export interface VideoConcept {
    title: string;
    hook: string;
    script: string;
    visuals: string;
}

// ====== DESIGNER TYPES ======
interface BaseDesignElement {
    id: string;
    type: 'text' | 'image' | 'shape';
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    zIndex: number;
}

export interface TextElement extends BaseDesignElement {
    type: 'text';
    content: string;
    fontSize: number; // Relative size, will be scaled
    fontWeight: 'normal' | 'bold';
    fontFamily: string;
    color: string;
    textAlign: 'left' | 'center' | 'right';
}

export interface ImageElement extends BaseDesignElement {
    type: 'image';
    prompt: string;
    imageUrl: string;
    opacity: number; // 0 to 1
}

export interface ShapeElement extends BaseDesignElement {
    type: 'shape';
    shapeType: 'rectangle' | 'ellipse';
    fillColor: string;
}

export type DesignElement = TextElement | ImageElement | ShapeElement;

// ====== AUTH & DATA TYPES ======
export interface SocialConnection {
    platform: SocialPlatform;
    username: string;
    connectedAt: number; // Timestamp
}