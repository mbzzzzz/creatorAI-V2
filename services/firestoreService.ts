
import type { UserProfile, BrandProfile, Post, PlanName, SocialPlatform, SocialConnection } from '../types';

const LOCAL_STORAGE_KEY = 'creatorai-data';

// A simplified user type to avoid Firebase dependency.
interface MockUser {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
}

const INITIAL_BRAND_PROFILE: BrandProfile = {
    name: 'Slick Kicks',
    audience: 'Gen Z sneakerheads who value style and sustainability.',
    tone: 'Confident, edgy, and slightly humorous.',
    product: 'Eco-friendly sneakers made from recycled materials.',
    keywords: 'sneakers, sustainable fashion, streetwear, recycled shoes',
};

const getLocalData = () => {
    try {
        const data = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (data) {
            return JSON.parse(data);
        }
    } catch (error) {
        console.error("Error reading from local storage", error);
    }
    // Return a default structure if nothing is in localStorage
    return {
        userProfile: null,
        brandProfile: INITIAL_BRAND_PROFILE,
        posts: [],
        connections: { Instagram: null, Facebook: null, TikTok: null, X: null }
    };
};

const setLocalData = (data: any) => {
    try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
        // Dispatch a custom event to notify listening components of the data change.
        window.dispatchEvent(new Event('storage-update'));
    } catch (error) {
        console.error("Error writing to local storage", error);
    }
};

// This function simulates Firestore's onSnapshot behavior for a specific data key.
const subscribeToData = (key: keyof ReturnType<typeof getLocalData>, callback: (data: any) => void, onError: (error: Error) => void) => {
    const handler = () => {
        try {
            const data = getLocalData();
            callback(data[key]);
        } catch(e) {
            onError(e instanceof Error ? e : new Error('An unexpected error occurred in localStorage.'));
        }
    };
    window.addEventListener('storage-update', handler);
    // Immediately call the handler to provide the initial data.
    handler();
    // Return an unsubscribe function to clean up the event listener.
    return () => window.removeEventListener('storage-update', handler);
}

// User Profile
export const createUserProfile = async (user: MockUser): Promise<UserProfile> => {
    const data = getLocalData();
    if (!data.userProfile) {
        data.userProfile = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            plan: 'trial',
            trialEnds: Date.now() + 7 * 24 * 60 * 60 * 1000,
            subscriptionStatus: 'trialing',
        };
        setLocalData(data);
    }
    return data.userProfile;
};

export const getUserProfile = (uid: string, callback: (profile: UserProfile | null) => void, onError: (error: Error) => void) => {
    return subscribeToData('userProfile', callback, onError);
};

export const updateSubscription = async (uid: string, plan: PlanName | 'trial', status: 'active' | 'expired') => {
    const data = getLocalData();
    if (data.userProfile) {
        data.userProfile.plan = plan;
        data.userProfile.subscriptionStatus = status;
        setLocalData(data);
    }
};

// Brand Profile
export const getBrandProfile = (uid: string, callback: (profile: BrandProfile | null) => void, onError: (error: Error) => void) => {
    return subscribeToData('brandProfile', (profile) => callback(profile || INITIAL_BRAND_PROFILE), onError);
};

export const updateBrandProfile = async (uid: string, profile: BrandProfile) => {
    const data = getLocalData();
    data.brandProfile = profile;
    setLocalData(data);
};

// Social Connections
export const getSocialConnections = (uid: string, callback: (connections: Record<SocialPlatform, SocialConnection | null>) => void, onError: (error: Error) => void) => {
    return subscribeToData('connections', callback, onError);
};

export const connectSocialAccount = async (uid: string, platform: SocialPlatform, username: string) => {
    const data = getLocalData();
    if (!data.connections) {
        data.connections = { Instagram: null, Facebook: null, TikTok: null, X: null };
    }
    data.connections[platform] = {
        platform,
        username,
        connectedAt: Date.now(),
    };
    setLocalData(data);
};

export const disconnectSocialAccount = async (uid: string, platform: SocialPlatform) => {
    const data = getLocalData();
    if (data.connections) {
        data.connections[platform] = null;
        setLocalData(data);
    }
};

// Posts
export const getPosts = (uid: string, callback: (posts: Post[]) => void, onError: (error: Error) => void) => {
     return subscribeToData('posts', (posts) => {
         const sortedPosts = (posts || []).sort((a: Post, b: Post) => b.scheduledAt - a.scheduledAt);
         callback(sortedPosts);
     }, onError);
};

export const addPost = async (uid: string, post: Post) => {
    const data = getLocalData();
    data.posts = [post, ...(data.posts || [])];
    setLocalData(data);
};

export const updatePostStatus = async (uid: string, postId: string, status: 'Posted' | 'Error') => {
    const data = getLocalData();
    const postIndex = (data.posts || []).findIndex((p: Post) => p.id === postId);
    if (postIndex > -1) {
        data.posts[postIndex].status = status;
        setLocalData(data);
    }
};
