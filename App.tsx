












import React, { useState, useCallback, ReactNode, useEffect, useRef } from 'react';
import { toPng } from 'html-to-image';

import type { BrandProfile, CampaignIdea, Post, Plan, PlanName, SocialPlatform, UserProfile, VideoConcept, DesignElement, TextElement, ImageElement, SocialConnection, ShapeElement } from './types';
import { Button, Card, Spinner, Input, Textarea } from './components/ui';
import { LogoIcon, DashboardIcon, CampaignIcon, SchedulerIcon, PricingIcon, SparklesIcon, CheckIcon, CloseIcon, AnalyticsIcon, LogoutIcon, VideoIcon, DesignerIcon, TrashIcon, AddIcon, SettingsIcon, InstagramIcon, FacebookIcon, TikTokIcon, XIcon, GoogleIcon, DownloadIcon, TextIcon, ImageIcon, ShapesIcon, LayersIcon, RotateIcon, ExportIcon } from './components/icons';
import { generateCampaignIdeas, generatePostCaption, generatePostImage, getOptimalPostingTime, generateVideoConcept, generateTopicalCampaignIdeas, generatePostVideo, generatePosterDesign } from './services/geminiService';
import { getUserProfile, getBrandProfile, getPosts, updateBrandProfile, addPost, updatePostStatus, createUserProfile, getSocialConnections, connectSocialAccount, disconnectSocialAccount, updateSubscription } from './services/firestoreService';


type View = 'dashboard' | 'campaigns' | 'scheduler' | 'analytics' | 'pricing' | 'designer' | 'settings';

const INITIAL_BRAND_PROFILE: BrandProfile = {
    name: 'Slick Kicks',
    audience: 'Gen Z sneakerheads who value style and sustainability.',
    tone: 'Confident, edgy, and slightly humorous.',
    product: 'Eco-friendly sneakers made from recycled materials.',
    keywords: 'sneakers, sustainable fashion, streetwear, recycled shoes',
};

// ====== AUTHENTICATION GATE (MODIFIED FOR TESTING) ======
const AuthGate: React.FC = () => {
    // Mock user to bypass login for testing purposes
    const mockUser = {
        uid: 'test-user-id-for-dev',
        email: 'dev.user@example.com',
        displayName: 'Dev User',
        photoURL: `https://api.dicebear.com/8.x/bottts/svg?seed=dev`,
    };

    const [isProfileReady, setIsProfileReady] = useState(false);

    useEffect(() => {
        const ensureProfile = async () => {
            // This function from the data service creates a profile if it doesn't exist,
            // ensuring the rest of the app can function with the mock user.
            await createUserProfile(mockUser);
            setIsProfileReady(true);
        };
        ensureProfile();
    }, []); // Empty dependency array ensures this runs only once

    if (!isProfileReady) {
        return <div className="flex items-center justify-center h-screen bg-dark-bg"><Spinner /></div>;
    }

    return <AppContent user={mockUser} />;
};

const ImagePreviewModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
    if (!imageUrl) return null;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Image Preview">
            <div className="relative" onClick={e => e.stopPropagation()}>
                <button onClick={onClose} className="absolute -top-4 -right-4 bg-dark-card rounded-full p-2 text-white hover:bg-dark-border transition-colors z-10" aria-label="Close image preview">
                    <CloseIcon className="w-6 h-6" />
                </button>
                <img src={imageUrl} alt="Enlarged preview" className="max-w-[80vw] max-h-[80vh] object-contain rounded-lg shadow-2xl" />
                <a
                    href={imageUrl}
                    download="creatorai-generated-image.jpg"
                    className="absolute bottom-4 right-4 bg-brand-primary text-white font-semibold px-4 py-2 rounded-lg hover:bg-brand-secondary transition-colors flex items-center gap-2"
                >
                    <DownloadIcon className="w-5 h-5"/>
                    Download
                </a>
            </div>
        </div>
    );
};

const VideoPreviewModal: React.FC<{ videoUrl: string; onClose: () => void; }> = ({ videoUrl, onClose }) => {
    if (!videoUrl) return null;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Video Preview">
            <div className="relative w-full max-w-4xl" onClick={e => e.stopPropagation()}>
                <button onClick={onClose} className="absolute -top-4 -right-4 bg-dark-card rounded-full p-2 text-white hover:bg-dark-border transition-colors z-10" aria-label="Close video preview">
                    <CloseIcon className="w-6 h-6" />
                </button>
                <video src={videoUrl} className="w-full h-auto max-h-[80vh] object-contain rounded-lg shadow-2xl bg-black" controls autoPlay loop playsInline />
                <a
                    href={videoUrl}
                    download="creatorai-generated-video.mp4"
                    className="absolute bottom-4 right-4 bg-brand-primary text-white font-semibold px-4 py-2 rounded-lg hover:bg-brand-secondary transition-colors flex items-center gap-2"
                >
                    <DownloadIcon className="w-5 h-5"/>
                    Download Video
                </a>
            </div>
        </div>
    );
};


// ====== MAIN APP ======
const AppContent: React.FC<{ user: { uid: string, photoURL: string | null } }> = ({ user }) => {
    const [currentView, setCurrentView] = useState<View>('designer');
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [brandProfile, setBrandProfile] = useState<BrandProfile>(INITIAL_BRAND_PROFILE);
    const [campaignIdeas, setCampaignIdeas] = useState<CampaignIdea[]>([]);
    const [posts, setPosts] = useState<Post[]>([]);
    const [connectedAccounts, setConnectedAccounts] = useState<Record<SocialPlatform, SocialConnection | null>>({
        Instagram: null, Facebook: null, TikTok: null, X: null,
    });
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [previewVideo, setPreviewVideo] = useState<string | null>(null);


    useEffect(() => {
        setIsLoading(true);
        setError(null); // Reset error on re-fetch

        const handleError = (err: Error) => {
            console.error("Data service error:", err);
            setError(`Failed to load data. There might be an issue with local storage access. Please try clearing site data and refresh.`);
            setIsLoading(false);
        };

        const unsubProfile = getUserProfile(user.uid, setUserProfile, handleError);
        
        const unsubBrand = getBrandProfile(user.uid, (profile) => {
             if (profile) setBrandProfile(profile);
        }, handleError);

        const unsubPosts = getPosts(user.uid, setPosts, handleError);

        const unsubConnections = getSocialConnections(user.uid, setConnectedAccounts, handleError);
        
        // Let initial data load. If an error occurs, isLoading is set to false by handleError.
        const timer = setTimeout(() => {
            if (error === null) {
                setIsLoading(false);
            }
        }, 1500);

        return () => {
            clearTimeout(timer);
            unsubProfile();
            unsubBrand();
            unsubPosts();
            unsubConnections();
        };
    }, [user.uid]);


    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedCampaign, setSelectedCampaign] = useState<CampaignIdea | null>(null);

    const handleCreatePost = (campaign: CampaignIdea) => {
        setSelectedCampaign(campaign);
        setIsModalOpen(true);
    };
    
    const handleSchedulePost = async (newPost: Post) => {
        setIsLoading(true);
        setError(null);
        try {
            await addPost(user.uid, newPost);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Failed to schedule post.');
        } finally {
            setIsLoading(false);
            setIsModalOpen(false);
        }
    };

    const handleUpdateBrandProfile = async (profile: BrandProfile) => {
        setBrandProfile(profile);
        await updateBrandProfile(user.uid, profile);
    }
    
    // Show spinner until we have a user profile OR an error occurs
    if (isLoading && !error) {
         return <div className="flex items-center justify-center h-screen bg-dark-bg"><Spinner /></div>;
    }
    
    if (!userProfile && !isLoading) {
         return (
            <div className="flex flex-col items-center justify-center h-screen bg-dark-bg text-center p-4">
                <h2 className="text-2xl font-bold text-red-400 mb-4">Could not load user profile.</h2>
                {error ? (
                    <p className="text-medium-text max-w-md">{error}</p>
                ) : (
                    <p className="text-medium-text">An unknown error occurred. Please try refreshing the page.</p>
                )}
            </div>
         );
    }
    
    // This check is for TypeScript, as userProfile could still be null here in theory
    if (!userProfile) {
        return <div className="flex items-center justify-center h-screen bg-dark-bg"><Spinner /></div>;
    }

    const pages = {
        dashboard: <DashboardPage setView={setCurrentView} posts={posts} ideasCount={campaignIdeas.length} onImagePreview={setPreviewImage} onVideoPreview={setPreviewVideo} />,
        campaigns: <CampaignGeneratorPage
            brandProfile={brandProfile}
            setBrandProfile={handleUpdateBrandProfile}
            ideas={campaignIdeas}
            setIdeas={setCampaignIdeas}
            onCreatePost={handleCreatePost}
            setLoading={setIsLoading}
            setError={setError}
        />,
        designer: <DesignerPage setLoading={setIsLoading} setError={setError} />,
        scheduler: <SchedulerPage posts={posts} setPosts={setPosts} uid={user.uid} onImagePreview={setPreviewImage} onVideoPreview={setPreviewVideo} />,
        analytics: <AnalyticsPage />,
        settings: <SettingsPage 
            connectedAccounts={connectedAccounts} 
            uid={user.uid}
            setLoading={setIsLoading}
            setError={setError}
        />,
        pricing: <PricingPage profile={userProfile} />
    };

    return (
        <div className="flex h-screen bg-dark-bg text-light-text font-sans">
            <Sidebar currentView={currentView} setView={setCurrentView} />
            <div className="flex-1 flex flex-col overflow-hidden">
                <Header view={currentView} profile={userProfile} />
                <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
                    {error && <div className="bg-red-500/20 border border-red-500 text-red-300 p-4 rounded-lg mb-6" role="alert">{error}</div>}
                    {isLoading && <div className="absolute inset-0 bg-dark-bg/50 flex items-center justify-center z-50"><Spinner /></div>}
                    
                    {pages[currentView]}

                </main>
            </div>
            {isModalOpen && selectedCampaign && (
                <PostCreatorModal
                    campaign={selectedCampaign}
                    onClose={() => setIsModalOpen(false)}
                    setLoading={setIsLoading}
                    setError={setError}
                    brandProfile={brandProfile}
                    userProfile={userProfile}
                    onSchedulePost={handleSchedulePost}
                    isLoading={isLoading}
                    connectedAccounts={connectedAccounts}
                    onImagePreview={setPreviewImage}
                    onVideoPreview={setPreviewVideo}
                />
            )}
            {previewImage && <ImagePreviewModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />}
            {previewVideo && <VideoPreviewModal videoUrl={previewVideo} onClose={() => setPreviewVideo(null)} />}
        </div>
    );
};


// ====== SIDEBAR & HEADER ======
const Sidebar: React.FC<{ currentView: View; setView: (view: View) => void; }> = ({ currentView, setView }) => {
    const navItems = [
        { id: 'dashboard', icon: DashboardIcon, label: 'Dashboard' },
        { id: 'campaigns', icon: CampaignIcon, label: 'Campaigns' },
        { id: 'designer', icon: DesignerIcon, label: 'Designer'},
        { id: 'scheduler', icon: SchedulerIcon, label: 'Scheduler' },
        { id: 'analytics', icon: AnalyticsIcon, label: 'Analytics' },
        { id: 'settings', icon: SettingsIcon, label: 'Settings'},
        { id: 'pricing', icon: PricingIcon, label: 'Plans' },
    ];
    
    const handleLogout = () => {
        alert("Logout is disabled for development testing.");
    };

    return (
        <nav className="w-16 md:w-64 bg-dark-card p-2 md:p-4 flex flex-col border-r border-dark-border">
            <div className="flex items-center gap-2 mb-10 p-2">
                <LogoIcon className="h-8 w-8 text-brand-primary" />
                <h1 className="hidden md:block text-2xl font-bold text-light-text">CreatorAI</h1>
            </div>
            <ul className="space-y-2 flex-1">
                {navItems.map(item => (
                    <li key={item.id}>
                        <a
                            href="#"
                            onClick={(e) => { e.preventDefault(); setView(item.id as View); }}
                            className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${
                                currentView === item.id ? 'bg-brand-primary/20 text-brand-primary' : 'hover:bg-dark-border/50 text-medium-text'
                            }`}
                        >
                            <item.icon className="h-6 w-6" />
                            <span className="hidden md:inline font-medium">{item.label}</span>
                        </a>
                    </li>
                ))}
            </ul>
            <div>
                 <a
                    href="#"
                    onClick={(e) => { e.preventDefault(); handleLogout(); }}
                    className={`flex items-center gap-3 p-3 rounded-lg transition-colors hover:bg-dark-border/50 text-medium-text`}
                >
                    <LogoutIcon className="h-6 w-6" />
                    <span className="hidden md:inline font-medium">Logout</span>
                </a>
            </div>
        </nav>
    );
};

const Header: React.FC<{ view: View, profile: UserProfile | null }> = ({ view, profile }) => {
    const title = view.charAt(0).toUpperCase() + view.slice(1);
    
    const PlanBadge = () => {
        if (!profile) return null;
        const base = "text-xs font-semibold px-3 py-1 rounded-full";
        switch (profile.plan) {
            case 'trial': return <span className={`${base} bg-green-500/20 text-green-300`}>7-Day Trial</span>;
            case 'Pro': return <span className={`${base} bg-brand-primary/20 text-brand-primary`}>Pro Plan</span>
            case 'Business': return <span className={`${base} bg-purple-500/20 text-purple-300`}>Business Plan</span>
            default: return <span className={`${base} bg-gray-500/20 text-gray-300`}>{profile.plan} Plan</span>;
        }
    };
    
    return (
        <header className="p-4 border-b border-dark-border flex justify-between items-center flex-shrink-0">
            <h2 className="text-2xl font-bold text-light-text">{title}</h2>
            <div className="flex items-center gap-4">
                <PlanBadge />
                <img src={profile?.photoURL || `https://api.dicebear.com/8.x/bottts/svg?seed=${profile?.uid || 'local'}`} className="rounded-full w-10 h-10 bg-dark-border" alt="User" />
            </div>
        </header>
    );
};


// ====== PAGES ======
const DashboardPage: React.FC<{ setView: (view: View) => void, posts: Post[], ideasCount: number, onImagePreview: (url: string) => void, onVideoPreview: (url: string) => void }> = ({ setView, posts, ideasCount, onImagePreview, onVideoPreview }) => {
    return (
        <div className="space-y-8">
            <Card className="bg-gradient-to-r from-brand-primary to-brand-secondary">
                <h3 className="text-2xl font-bold">Welcome back!</h3>
                <p className="text-purple-200 mt-1">Ready to create some magic? Let's get started.</p>
                <div className="mt-4 flex gap-4">
                    <Button variant="secondary" onClick={() => setView('campaigns')}><SparklesIcon className="w-5 h-5 inline mr-2"/>Generate New Campaign</Button>
                    <Button variant="secondary" onClick={() => setView('designer')}><DesignerIcon className="w-5 h-5 inline mr-2"/>Open Designer</Button>
                </div>
            </Card>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card>
                    <h4 className="font-bold text-xl text-light-text">Scheduled Posts</h4>
                    <p className="text-5xl font-bold mt-2">{posts.filter(p => p.status === 'Scheduled').length}</p>
                    <p className="text-medium-text">Ready to go live</p>
                </Card>
                <Card>
                    <h4 className="font-bold text-xl text-light-text">Campaign Ideas</h4>
                    <p className="text-5xl font-bold mt-2">{ideasCount}</p>
                    <p className="text-medium-text">Generated and ready</p>
                </Card>
                 <Card>
                    <h4 className="font-bold text-xl text-light-text">Engagement (Mock)</h4>
                    <p className="text-5xl font-bold mt-2">12.4K</p>
                    <p className="text-medium-text">+15% this week</p>
                </Card>
            </div>
            <div>
                <h3 className="text-xl font-bold mb-4">Upcoming Posts</h3>
                {posts.length > 0 ? (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {posts.filter(p => p.status === 'Scheduled').slice(0, 3).map(post => <PostCard key={post.id} post={post} onImagePreview={onImagePreview} onVideoPreview={onVideoPreview} />)}
                    </div>
                ) : <p className="text-medium-text">No posts scheduled yet. Go generate a campaign!</p>}
            </div>
        </div>
    );
};


const CampaignGeneratorPage: React.FC<{
    brandProfile: BrandProfile;
    setBrandProfile: (profile: BrandProfile) => void;
    ideas: CampaignIdea[];
    setIdeas: (ideas: CampaignIdea[]) => void;
    onCreatePost: (campaign: CampaignIdea) => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
}> = ({ brandProfile, setBrandProfile, ideas, setIdeas, onCreatePost, setLoading, setError }) => {
    const [useTopical, setUseTopical] = useState(false);
    const [grounding, setGrounding] = useState<any[]>([]);

    const handleProfileChange = (field: keyof BrandProfile, value: string) => {
        setBrandProfile({ ...brandProfile, [field]: value });
    };

    const handleGenerate = async () => {
        setError(null);
        setLoading(true);
        setGrounding([]);
        try {
            let newIdeas: CampaignIdea[] = [];
            if(useTopical) {
                const result = await generateTopicalCampaignIdeas(brandProfile);
                newIdeas = result.ideas;
                setGrounding(result.grounding);
            } else {
                newIdeas = await generateCampaignIdeas(brandProfile);
            }
            setIdeas(newIdeas);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1">
                <Card>
                    <h3 className="text-xl font-bold mb-4">Brand Profile</h3>
                    <div className="space-y-4">
                        <Input label="Brand Name" value={brandProfile.name} onChange={e => handleProfileChange('name', e.target.value)} />
                        <Textarea label="Target Audience" value={brandProfile.audience} onChange={e => handleProfileChange('audience', e.target.value)} />
                        <Textarea label="Brand Tone" value={brandProfile.tone} onChange={e => handleProfileChange('tone', e.target.value)} />
                        <Textarea label="Product/Service" value={brandProfile.product} onChange={e => handleProfileChange('product', e.target.value)} />
                        <Input label="Keywords (comma-separated)" value={brandProfile.keywords} onChange={e => handleProfileChange('keywords', e.target.value)} />

                        <div className="flex justify-center gap-4">
                            <Button onClick={handleGenerate} className="w-full justify-center flex items-center gap-2">
                                <SparklesIcon className="w-5 h-5"/>
                                Generate Ideas
                            </Button>
                        </div>
                        <div className="flex items-center justify-center pt-2">
                            <input type="checkbox" id="topical" checked={useTopical} onChange={e => setUseTopical(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-primary focus:ring-brand-secondary"/>
                            <label htmlFor="topical" className="ml-2 block text-sm text-medium-text">Use Google Search for topical ideas</label>
                        </div>
                    </div>
                </Card>
            </div>
            <div className="lg:col-span-2">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold">Generated Campaign Ideas</h3>
                    {grounding.length > 0 && <p className="text-xs text-medium-text">Fact-checked with Google Search</p>}
                </div>
                {ideas.length > 0 ? (
                    <div className="space-y-4">
                        {ideas.map((idea, i) => (
                            <Card key={i}>
                                <h4 className="text-lg font-bold text-brand-primary">{idea.title}</h4>
                                <p className="text-medium-text mt-2">{idea.concept}</p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    {idea.platforms.map(p => <span key={p} className="bg-dark-bg text-xs font-semibold px-2 py-1 rounded-full">{p}</span>)}
                                    {idea.formats.map(f => <span key={f} className="bg-dark-border text-xs font-semibold px-2 py-1 rounded-full">{f}</span>)}
                                </div>
                                <Button onClick={() => onCreatePost(idea)} className="mt-4">Create Post from this Idea</Button>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="text-center">
                        <p className="text-medium-text">Your generated campaign ideas will appear here. Fill out your brand profile and click "Generate" to start.</p>
                    </Card>
                )}
            </div>
        </div>
    );
};

const SchedulerPage: React.FC<{ posts: Post[], setPosts: React.Dispatch<React.SetStateAction<Post[]>>, uid: string, onImagePreview: (url: string) => void, onVideoPreview: (url: string) => void }> = ({ posts, setPosts, uid, onImagePreview, onVideoPreview }) => {
    useEffect(() => {
        const interval = setInterval(() => {
            const now = Date.now();
            posts.forEach(post => {
                if (post.status === 'Scheduled' && post.scheduledAt < now) {
                    updatePostStatus(uid, post.id, 'Posted');
                }
            })
        }, 60 * 1000); // Check every minute

        return () => clearInterval(interval);
    }, [posts, uid]);

    return (
    <div>
        <h3 className="text-xl font-bold mb-4">Content Scheduler</h3>
        {posts.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {posts.map(post => <PostCard key={post.id} post={post} onImagePreview={onImagePreview} onVideoPreview={onVideoPreview} />)}
            </div>
        ) : (
             <Card className="text-center py-12">
                <p className="text-medium-text">No posts have been scheduled yet.</p>
                <p className="text-medium-text mt-1">Go to the Campaigns page to create your first post.</p>
            </Card>
        )}
    </div>
    )
};

const PostCard: React.FC<{ post: Post, onImagePreview: (url: string) => void, onVideoPreview: (url: string) => void }> = ({ post, onImagePreview, onVideoPreview }) => (
    <Card className="flex flex-col">
        <div
            className="w-full h-48 object-cover rounded-lg mb-4 bg-dark-bg cursor-pointer"
            onClick={() => {
                if (post.type === 'video' && post.videoUrl) {
                    onVideoPreview(post.videoUrl);
                } else {
                    onImagePreview(post.imageUrl);
                }
            }}
            role="button"
            aria-label="Enlarge post media"
        >
             {post.type === 'video' && post.videoUrl ? (
                <video src={post.videoUrl} className="w-full h-full object-cover" loop autoPlay muted playsInline poster={post.imageUrl} />
            ) : (
                <img src={post.imageUrl} alt={post.imagePrompt} className="w-full h-full object-cover" />
            )}
        </div>
        <div className="flex-1">
            <p className="text-sm text-medium-text mb-2 line-clamp-3">{post.caption}</p>
        </div>
        <div className="mt-4 pt-4 border-t border-dark-border flex justify-between items-center text-sm">
            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                post.status === 'Scheduled' ? 'bg-blue-500/20 text-blue-300' 
                : post.status === 'Posted' ? 'bg-green-500/20 text-green-300'
                : 'bg-red-500/20 text-red-300'
            }`}>{post.status}</span>
            <div className="text-right">
                <p className="font-semibold">{post.platform}</p>
                <p className="text-medium-text">{new Date(post.scheduledAt).toLocaleString()}</p>
            </div>
        </div>
    </Card>
);

type DesignerTab = 'inspector' | 'layers';

const DesignerPage: React.FC<{
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
}> = ({ setLoading, setError }) => {
    
    const [prompt, setPrompt] = useState('A poster for a new coffee shop opening, with a retro vibe.');
    const [design, setDesign] = useState<{ backgroundColor: string; elements: DesignElement[] } | null>(null);
    const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<DesignerTab>('inspector');
    const [canvasDims, setCanvasDims] = useState({ width: 0, height: 0 });
    
    const canvasRef = useRef<HTMLDivElement>(null);
    const canvasContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const canvas = canvasContainerRef.current;
        if (!canvas) return;

        const resizeObserver = new ResizeObserver(entries => {
            for (let entry of entries) {
                const { width, height } = entry.contentRect;
                setCanvasDims({ width, height });
            }
        });

        resizeObserver.observe(canvas);
        return () => {
            if (canvas) resizeObserver.unobserve(canvas);
        }
    }, []);

    const handleGeneratePoster = async () => {
        if (!prompt) return;
        setLoading(true);
        setError(null);
        setDesign(null);
        setSelectedElementId(null);
        try {
            const newDesign = await generatePosterDesign(prompt);
            setDesign(newDesign);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
            setDesign(null);
        } finally {
            setLoading(false);
        }
    };
    
    const updateElement = (id: string, updates: Partial<DesignElement>) => {
        setDesign(prev => {
            if (!prev) return null;
            return {
                ...prev,
                elements: prev.elements.map(el =>
                    el.id === id ? ({ ...el, ...updates } as DesignElement) : el
                ),
            };
        });
    };
    
    const addElement = (type: 'text' | 'shape') => {
        let newElement: DesignElement;
        const topZIndex = design ? Math.max(...design.elements.map(e => e.zIndex), -1) + 1 : 0;

        if (type === 'text') {
            newElement = {
                id: crypto.randomUUID(), type: 'text', x: 10, y: 10, width: 30, height: 10, rotation: 0,
                zIndex: topZIndex, content: 'New Text', fontSize: 80, fontWeight: 'normal',
                fontFamily: 'Arial', color: '#FFFFFF', textAlign: 'center'
            } as TextElement;
        } else { // shape
            newElement = {
                id: crypto.randomUUID(), type: 'shape', x: 10, y: 10, width: 25, height: 25, rotation: 0,
                zIndex: topZIndex, shapeType: 'rectangle', fillColor: '#6d28d9'
            } as ShapeElement;
        }
        
        setDesign(prev => ({
            backgroundColor: prev?.backgroundColor || '#0F172A',
            elements: [...(prev?.elements || []), newElement]
        }));
        setSelectedElementId(newElement.id);
    };
    
    const deleteElement = (id: string) => {
        setDesign(prev => {
            if (!prev) return null;
            return {
                ...prev,
                elements: prev.elements.filter(el => el.id !== id)
            };
        });
        if (selectedElementId === id) {
            setSelectedElementId(null);
        }
    };
    
    const reorderElements = (newElements: DesignElement[]) => {
        const updatedElements = newElements.map((el, index) => ({...el, zIndex: index}));
        setDesign(prev => prev ? {...prev, elements: updatedElements} : null);
    }
    
    const handleExport = useCallback(() => {
        if (canvasRef.current === null) return;
        setSelectedElementId(null); // Deselect before export to hide handles
        
        setTimeout(() => { // Allow UI to update
            setLoading(true);
            toPng(canvasRef.current!, { cacheBust: true, pixelRatio: 2 })
                .then((dataUrl) => {
                    const link = document.createElement('a');
                    link.download = 'poster-design.png';
                    link.href = dataUrl;
                    link.click();
                })
                .catch((err) => {
                    setError('Failed to export image. Please try again.');
                    console.error('oops, something went wrong!', err);
                })
                .finally(() => setLoading(false));
        }, 100);

    }, [canvasRef, setLoading, setError]);

    const selectedElement = design?.elements.find(el => el.id === selectedElementId);

    return (
        <div className="flex w-full h-full gap-4 overflow-hidden">
            {/* Left Panel: Toolbar */}
            <div className="flex-shrink-0 flex flex-col items-center gap-4 bg-dark-card p-3 rounded-xl">
                 <h3 className="text-xl font-bold">Designer</h3>
                 <Textarea
                    label="Poster Prompt"
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    rows={6}
                />
                <Button onClick={handleGeneratePoster} className="w-full flex justify-center gap-2">
                    <SparklesIcon className="w-5 h-5"/> Generate
                </Button>
                <div className="w-full border-t border-dark-border my-2"></div>
                <h4 className="font-semibold text-medium-text">Add Element</h4>
                <div className="w-full space-y-2">
                    <Button variant="secondary" onClick={() => addElement('text')} className="w-full flex items-center justify-center gap-2">
                        <TextIcon className="w-5 h-5"/> Text
                    </Button>
                    <Button variant="secondary" onClick={() => addElement('shape')} className="w-full flex items-center justify-center gap-2">
                        <ShapesIcon className="w-5 h-5"/> Shape
                    </Button>
                </div>
                 <div className="w-full border-t border-dark-border my-2"></div>
                 <div className="w-full space-y-2 mt-auto">
                     <Button variant="secondary" onClick={handleExport} className="w-full flex items-center justify-center gap-2">
                        <ExportIcon className="w-5 h-5"/> Export PNG
                    </Button>
                     <Button variant="secondary" onClick={() => setDesign(null)} className="w-full flex justify-center gap-2 text-red-400 hover:bg-red-500/20">
                        <TrashIcon className="w-5 h-5"/> Clear Canvas
                    </Button>
                 </div>
            </div>

            {/* Center Panel: Canvas */}
            <div ref={canvasContainerRef} className="flex-1 flex items-center justify-center bg-dark-bg/50 rounded-xl p-4 overflow-hidden">
                <div 
                    ref={canvasRef}
                    className="aspect-[2/3] w-full max-w-full max-h-full relative rounded-lg shadow-2xl overflow-hidden border border-dark-border"
                    style={{ backgroundColor: design?.backgroundColor || '#1E293B' }}
                    onClick={(e) => { e.stopPropagation(); setSelectedElementId(null);}}
                >
                    {design ? (
                        [...design.elements].sort((a,b) => a.zIndex - b.zIndex).map(el => (
                           <EditableElement 
                            key={el.id}
                            element={el}
                            isSelected={selectedElementId === el.id}
                            onSelect={setSelectedElementId}
                            updateElement={updateElement}
                            canvasRef={canvasRef}
                            canvasDims={canvasDims}
                           />
                        ))
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-medium-text p-8 text-center">
                            <DesignerIcon className="w-16 h-16 mb-4"/>
                            <p>Your poster design will appear here.</p>
                            <p className="text-sm">Describe your vision and click "Generate" to start.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Right Panel: Inspector & Layers */}
            <div className="w-72 flex-shrink-0 bg-dark-card rounded-xl flex flex-col overflow-hidden">
                <div className="flex border-b border-dark-border">
                    <button onClick={() => setActiveTab('inspector')} className={`flex-1 p-3 font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'inspector' ? 'text-brand-primary bg-dark-border' : 'text-medium-text hover:bg-dark-bg/50'}`}><SettingsIcon className="w-5 h-5"/> Inspector</button>
                    <button onClick={() => setActiveTab('layers')} className={`flex-1 p-3 font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'layers' ? 'text-brand-primary bg-dark-border' : 'text-medium-text hover:bg-dark-bg/50'}`}><LayersIcon className="w-5 h-5"/> Layers</button>
                </div>
                <div className="flex-1 overflow-y-auto p-4">
                    {activeTab === 'inspector' ? (
                         selectedElement ? (
                             <InspectorPanel 
                                key={selectedElement.id} // Re-mount component on element change
                                element={selectedElement} 
                                updateElement={updateElement}
                             />
                        ) : (
                             <div className="text-center text-medium-text pt-10">
                                <p>Select an element on the canvas to edit its properties here.</p>
                             </div>
                        )
                    ) : (
                        <LayersPanel 
                            elements={design?.elements || []}
                            selectedElementId={selectedElementId}
                            onSelect={setSelectedElementId}
                            onDelete={deleteElement}
                            onReorder={reorderElements}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

const EditableElement: React.FC<{
    element: DesignElement;
    isSelected: boolean;
    onSelect: (id: string) => void;
    updateElement: (id: string, updates: Partial<DesignElement>) => void;
    canvasRef: React.RefObject<HTMLDivElement>;
    canvasDims: { width: number; height: number };
}> = ({ element, isSelected, onSelect, updateElement, canvasRef, canvasDims }) => {
    
    const elementRef = useRef<HTMLDivElement>(null);
    const interaction = useRef<{
        type: 'drag' | 'resize' | 'rotate';
        startMouse: { x: number; y: number };
        startElement: DesignElement;
        // Rotation specific
        startAngleRad?: number;
        rotationCenter?: { x: number, y: number };
    } | null>(null);

    const handleInteractionStart = (e: React.MouseEvent, interactionType: 'drag' | 'resize' | 'rotate') => {
        e.preventDefault();
        e.stopPropagation();

        if (!elementRef.current || !canvasRef.current || interaction.current) return;
        
        onSelect(element.id);

        const canvasRect = canvasRef.current.getBoundingClientRect();
        if (canvasRect.width === 0 || canvasRect.height === 0) return;

        const startMouse = { x: e.clientX, y: e.clientY };
        const startElement = { ...element };

        interaction.current = { type: interactionType, startMouse, startElement };
        
        if (interactionType === 'rotate') {
             const elRect = elementRef.current.getBoundingClientRect();
             const centerX = elRect.left + elRect.width / 2;
             const centerY = elRect.top + elRect.height / 2;
             interaction.current.rotationCenter = { x: centerX, y: centerY };
             interaction.current.startAngleRad = Math.atan2(startMouse.y - centerY, startMouse.x - centerX);
        }

        const handleMouseMove = (moveEvent: MouseEvent) => {
            if (!interaction.current) return;

            const { type, startMouse, startElement, startAngleRad, rotationCenter } = interaction.current;
            
            const dx = (moveEvent.clientX - startMouse.x) / canvasRect.width * 100;
            const dy = (moveEvent.clientY - startMouse.y) / canvasRect.height * 100;

            if (type === 'drag') {
                const newX = startElement.x + dx;
                const newY = startElement.y + dy;
                if (!isNaN(newX) && !isNaN(newY)) {
                    updateElement(element.id, { x: newX, y: newY });
                }
            
            } else if (type === 'resize') {
                const rad = startElement.rotation * Math.PI / 180;
                const cos = Math.cos(rad);
                const sin = Math.sin(rad);

                // Project mouse delta onto the element's rotated axes
                const dWidth = dx * cos + dy * sin;
                const dHeight = -dx * sin + dy * cos;

                const newWidth = Math.max(5, startElement.width + dWidth);
                const newHeight = Math.max(5, startElement.height + dHeight);

                if (!isNaN(newWidth) && !isNaN(newHeight)) {
                    updateElement(element.id, { width: newWidth, height: newHeight });
                }
            
            } else if (type === 'rotate' && rotationCenter && startAngleRad !== undefined) {
                const currentAngleRad = Math.atan2(moveEvent.clientY - rotationCenter.y, moveEvent.clientX - rotationCenter.x);
                const deltaAngle = (currentAngleRad - startAngleRad) * (180 / Math.PI);
                const newRotation = startElement.rotation + deltaAngle;
                if (!isNaN(newRotation)) {
                    updateElement(element.id, { rotation: newRotation });
                }
            }
        };

        const handleMouseUp = () => {
            interaction.current = null;
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    };

    const elementStyle: React.CSSProperties = {
        left: `${element.x}%`,
        top: `${element.y}%`,
        width: `${element.width}%`,
        height: `${element.height}%`,
        transform: `rotate(${element.rotation}deg)`,
        position: 'absolute',
        zIndex: element.zIndex,
    };

    const renderContent = () => {
        switch (element.type) {
            case 'text':
                if (!canvasDims.height) return null; // Prevent rendering before canvas dimensions are known

                const elementPixelHeight = canvasDims.height * (element.height / 100);
                const fontSizePercentage = element.fontSize || 80;
                const dynamicFontSize = elementPixelHeight * (fontSizePercentage / 100);

                return <div
                    className="w-full h-full flex items-center justify-center p-1"
                    style={{
                        color: element.color,
                        fontSize: `${Math.max(dynamicFontSize, 6)}px`, // Minimum font size
                        fontWeight: element.fontWeight,
                        fontFamily: element.fontFamily,
                        textAlign: element.textAlign,
                        lineHeight: 1.1,
                        whiteSpace: 'normal',
                        overflowWrap: 'break-word',
                        overflow: 'hidden',
                    }}
                ><span>{element.content}</span></div>;
            case 'image':
                if (element.imageUrl === 'GENERATION_FAILED') {
                    return (
                        <div className="w-full h-full bg-red-900/50 text-red-300 flex flex-col items-center justify-center p-2 text-center text-xs border border-red-500/50">
                            <ImageIcon className="w-6 h-6 mb-1" />
                            Image failed to generate.
                        </div>
                    );
                }
                return <img src={element.imageUrl} style={{ opacity: element.opacity }} className="w-full h-full object-cover" alt={element.prompt} />;
            case 'shape':
                return <div
                    className="w-full h-full"
                    style={{
                        backgroundColor: element.fillColor,
                        borderRadius: element.shapeType === 'ellipse' ? '50%' : '0'
                    }}
                />;
            default: return null;
        }
    };
    
    return (
        <div
            ref={elementRef}
            style={elementStyle}
            className={`cursor-grab ${isSelected ? 'outline-dashed outline-2 outline-brand-primary outline-offset-2' : ''}`}
            onMouseDown={(e) => handleInteractionStart(e, 'drag')}
            onClick={(e) => e.stopPropagation()} // Prevent canvas deselection
        >
            {renderContent()}
            {isSelected && (
                <>
                    <div
                        className="absolute -bottom-2 -right-2 w-4 h-4 bg-white border-2 border-brand-primary rounded-full cursor-se-resize z-10"
                        onMouseDown={(e) => handleInteractionStart(e, 'resize')}
                    />
                     <div
                        className="absolute -top-6 left-1/2 -translate-x-1/2 w-5 h-5 bg-white border-2 border-brand-primary rounded-full cursor-alias flex items-center justify-center z-10"
                        onMouseDown={(e) => handleInteractionStart(e, 'rotate')}
                    ><RotateIcon className="w-3 h-3 text-brand-primary"/></div>
                </>
            )}
        </div>
    );
};

const InspectorPanel: React.FC<{
    element: DesignElement;
    updateElement: (id: string, updates: Partial<DesignElement>) => void;
}> = ({ element, updateElement }) => {
    
    const handleUpdate = (updates: Partial<DesignElement>) => {
        updateElement(element.id, updates);
    };

    const commonFields = (
        <>
            <div className="grid grid-cols-2 gap-2">
                <Input label="X (%)" type="number" value={Math.round(element.x)} onChange={e => handleUpdate({ x: parseInt(e.target.value) })} />
                <Input label="Y (%)" type="number" value={Math.round(element.y)} onChange={e => handleUpdate({ y: parseInt(e.target.value) })} />
            </div>
             <div className="grid grid-cols-2 gap-2">
                <Input label="W (%)" type="number" value={Math.round(element.width)} onChange={e => handleUpdate({ width: parseInt(e.target.value) })} />
                <Input label="H (%)" type="number" value={Math.round(element.height)} onChange={e => handleUpdate({ height: parseInt(e.target.value) })} />
            </div>
             <div>
                <label className="block text-sm font-medium text-medium-text mb-1">Rotation ({Math.round(element.rotation)}°)</label>
                <input type="range" min="-180" max="180" value={element.rotation} onChange={e => handleUpdate({ rotation: parseInt(e.target.value) })} className="w-full h-2 bg-dark-border rounded-lg appearance-none cursor-pointer"/>
            </div>
        </>
    );

    return (
        <div className="space-y-4">
            <p className="text-sm font-semibold bg-dark-border px-2 py-1 rounded text-center">Editing: <span className="capitalize">{element.type}</span></p>
            {element.type === 'text' && (
                <div className="space-y-4">
                    <Textarea label="Content" value={element.content} onChange={e => handleUpdate({ content: e.target.value })}/>
                    <Input label="Font Size (% of height)" type="number" value={element.fontSize} onChange={e => handleUpdate({ fontSize: parseInt(e.target.value) })} />
                    <Input label="Color" type="color" value={element.color} onChange={e => handleUpdate({ color: e.target.value })} className="p-1 h-10 w-full" />
                     <div>
                        <label className="block text-sm font-medium text-medium-text mb-1">Style</label>
                        <div className="grid grid-cols-2 gap-2">
                             <select value={element.fontWeight} onChange={e => handleUpdate({ fontWeight: e.target.value as 'normal' | 'bold' })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary">
                                <option value="normal">Normal</option>
                                <option value="bold">Bold</option>
                            </select>
                            <select value={element.textAlign} onChange={e => handleUpdate({ textAlign: e.target.value as any })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary">
                                <option value="left">Left</option>
                                <option value="center">Center</option>
                                <option value="right">Right</option>
                            </select>
                        </div>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-medium-text mb-1">Font Family</label>
                        <select value={element.fontFamily} onChange={e => handleUpdate({ fontFamily: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary">
                            <option>Arial</option><option>Georgia</option><option>Verdana</option><option>Impact</option><option>Courier New</option>
                        </select>
                    </div>
                    {commonFields}
                </div>
            )}
            {element.type === 'image' && (
                <div className="space-y-4">
                    <Textarea label="Image Prompt" value={element.prompt} onChange={e => handleUpdate({ prompt: e.target.value })} rows={4} />
                     <div>
                        <label className="block text-sm font-medium text-medium-text mb-1">Opacity ({Math.round(element.opacity * 100)}%)</label>
                        <input type="range" min="0" max="1" step="0.01" value={element.opacity} onChange={e => handleUpdate({ opacity: parseFloat(e.target.value) })} className="w-full h-2 bg-dark-border rounded-lg appearance-none cursor-pointer"/>
                    </div>
                    {commonFields}
                </div>
            )}
            {element.type === 'shape' && (
                <div className="space-y-4">
                     <Input label="Fill Color" type="color" value={element.fillColor} onChange={e => handleUpdate({ fillColor: e.target.value })} className="p-1 h-10 w-full" />
                      <div>
                        <label className="block text-sm font-medium text-medium-text mb-1">Shape Type</label>
                        <select value={element.shapeType} onChange={e => handleUpdate({ shapeType: e.target.value as any })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary">
                            <option value="rectangle">Rectangle</option>
                            <option value="ellipse">Ellipse</option>
                        </select>
                    </div>
                    {commonFields}
                </div>
            )}
        </div>
    )
}

const LayersPanel: React.FC<{
    elements: DesignElement[];
    selectedElementId: string | null;
    onSelect: (id: string) => void;
    onDelete: (id: string) => void;
    onReorder: (elements: DesignElement[]) => void;
}> = ({ elements, selectedElementId, onSelect, onDelete, onReorder }) => {
    
    const dragItem = useRef<number | null>(null);
    const dragOverItem = useRef<number | null>(null);
    
    const handleDragSort = () => {
        if(dragItem.current === null || dragOverItem.current === null) return;
        const newElements = [...elements];
        const [reorderedItem] = newElements.splice(dragItem.current, 1);
        newElements.splice(dragOverItem.current, 0, reorderedItem);
        dragItem.current = null;
        dragOverItem.current = null;
        onReorder(newElements);
    }
    
    const sortedElements = [...elements].sort((a, b) => b.zIndex - a.zIndex);
    const elementMap = new Map(elements.map((el, i) => [el.id, i]));
    const getSortedIndex = (id: string) => sortedElements.findIndex(el => el.id === id);

    return (
        <div className="space-y-2">
             {sortedElements.length === 0 ? (
                 <div className="text-center text-medium-text pt-10">
                    <p>No layers yet. Add an element to the canvas.</p>
                 </div>
             ) : (
                sortedElements.map((el, index) => (
                    <div 
                        key={el.id}
                        draggable
                        onDragStart={() => dragItem.current = getSortedIndex(el.id)}
                        onDragEnter={() => dragOverItem.current = getSortedIndex(el.id)}
                        onDragEnd={handleDragSort}
                        onDragOver={(e) => e.preventDefault()}
                        onClick={() => onSelect(el.id)}
                        className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${selectedElementId === el.id ? 'bg-brand-primary/20' : 'hover:bg-dark-border/50'}`}
                    >
                         {el.type === 'text' ? <TextIcon className="w-5 h-5 flex-shrink-0" />
                          : el.type === 'image' ? <ImageIcon className="w-5 h-5 flex-shrink-0" />
                          : <ShapesIcon className="w-5 h-5 flex-shrink-0" />}
                        <span className="flex-1 truncate text-sm">{el.type === 'text' ? el.content : el.type === 'image' ? el.prompt : `${el.shapeType} shape`}</span>
                        <button onClick={(e) => {e.stopPropagation(); onDelete(el.id)}} className="p-1 rounded-full hover:bg-red-500/20 text-medium-text hover:text-red-400">
                            <TrashIcon className="w-4 h-4" />
                        </button>
                    </div>
                ))
            )}
        </div>
    );
}

const socialPlatforms: { id: SocialPlatform; icon: React.FC<{className?: string}>; name: string }[] = [
    { id: 'Instagram', icon: InstagramIcon, name: 'Instagram' },
    { id: 'Facebook', icon: FacebookIcon, name: 'Facebook' },
    { id: 'TikTok', icon: TikTokIcon, name: 'TikTok' },
    { id: 'X', icon: XIcon, name: 'X (Twitter)' },
];

const SettingsPage: React.FC<{
    connectedAccounts: Record<SocialPlatform, SocialConnection | null>;
    uid: string;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
}> = ({ connectedAccounts, uid, setLoading, setError }) => {
    
    const [connecting, setConnecting] = useState<Partial<Record<SocialPlatform, boolean>>>({});

    const handleToggleConnection = async (platform: SocialPlatform) => {
        setError(null);
        setLoading(true);
        const isConnected = !!connectedAccounts[platform];

        try {
            if (isConnected) {
                await disconnectSocialAccount(uid, platform);
            } else {
                // In a real app, this would trigger an OAuth flow. Here we'll prompt for a username.
                const username = prompt(`Enter your ${platform} username to connect:`, `@my_${platform}_handle`);
                if (username) {
                    await connectSocialAccount(uid, platform, username);
                }
            }
        } catch (e) {
            setError(`Failed to ${isConnected ? 'disconnect' : 'connect'} ${platform}.`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-8 max-w-3xl mx-auto">
            <h3 className="text-2xl font-bold">Settings</h3>
            <Card>
                <h4 className="text-xl font-bold mb-1">Connected Accounts</h4>
                <p className="text-medium-text mb-6">Connect your social media accounts to allow CreatorAI to schedule and publish posts directly.</p>
                <div className="space-y-4">
                    {socialPlatforms.map(({ id, icon: Icon, name }) => {
                        const connection = connectedAccounts[id];
                        return (
                        <div key={id} className="flex items-center justify-between p-4 bg-dark-bg border border-dark-border rounded-lg">
                            <div className="flex items-center gap-4">
                                <Icon className="w-8 h-8"/>
                                <div className="flex flex-col">
                                    <span className="font-semibold text-lg">{name}</span>
                                    {connection && <span className="text-sm text-medium-text">{connection.username}</span>}
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                {connection && <div className="hidden sm:flex items-center gap-2 text-green-400"><CheckIcon className="w-5 h-5" /> Connected</div>}
                                <Button
                                    variant={connection ? 'secondary' : 'primary'}
                                    onClick={() => handleToggleConnection(id)}
                                    className="w-32 flex justify-center"
                                >
                                    {connection ? 'Disconnect' : 'Connect'}
                                </Button>
                            </div>
                        </div>
                    )})}
                </div>
            </Card>
        </div>
    );
};

const AnalyticsPage: React.FC = () => {
    return (
        <div className="space-y-8">
            <h3 className="text-2xl font-bold">Performance Analytics</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                 <Card>
                    <h4 className="font-bold text-xl text-light-text">Total Reach</h4>
                    <p className="text-5xl font-bold mt-2">78.2K</p>
                    <p className="text-green-400">+12% last 30 days</p>
                </Card>
                <Card>
                    <h4 className="font-bold text-xl text-light-text">Total Engagement</h4>
                    <p className="text-5xl font-bold mt-2">12.4K</p>
                    <p className="text-green-400">+15% last 30 days</p>
                </Card>
                <Card>
                    <h4 className="font-bold text-xl text-light-text">Posts Published</h4>
                    <p className="text-5xl font-bold mt-2">34</p>
                    <p className="text-medium-text">In last 30 days</p>
                </Card>
                 <Card>
                    <h4 className="font-bold text-xl text-light-text">Follower Growth</h4>
                    <p className="text-5xl font-bold mt-2">+1,204</p>
                    <p className="text-medium-text">In last 30 days</p>
                </Card>
            </div>
            <Card>
                <h4 className="text-xl font-bold mb-4">Engagement Over Time</h4>
                <div className="w-full h-64 bg-dark-bg rounded-lg flex items-center justify-center text-medium-text border border-dark-border">
                    Chart Placeholder
                </div>
            </Card>
        </div>
    );
};


const PRICING_PLANS: Plan[] = [
    { name: 'Starter', price: '49', features: ['5 Campaign Ideas/mo', '10 AI-Generated Posts', 'Manual Scheduling', '1 Social Profile'], isFeatured: false },
    { name: 'Pro', price: '99', features: ['Unlimited Campaign Ideas', 'Unlimited AI Posts', 'Automated Smart Scheduling', '5 Social Profiles', 'Performance Analytics'], isFeatured: true },
    { name: 'Business', price: '249', features: ['All Pro features', 'AI-Generated Video Content', 'AI Poster Designer', 'Dedicated Account Manager'], isFeatured: false },
];

const PricingPage: React.FC<{ profile: UserProfile, embedded?: boolean; onPlanSelected?: () => void}> = ({ profile, embedded = false, onPlanSelected }) => {
    
    const handleSelectPlan = async (plan: Plan) => {
        alert(`You have subscribed to the ${plan.name} plan! (This is a simulation of the payment flow)`);
        // In a real app, this would trigger a Stripe Checkout flow.
        // On success, we would update the user's profile in Firestore.
        await updateSubscription(profile.uid, plan.name, 'active');
        if (onPlanSelected) {
            onPlanSelected();
        }
    };
    
    return (
        <div className={`max-w-4xl mx-auto ${!embedded && "py-8"}`}>
            {!embedded && (
                <div className="text-center mb-12">
                    <h2 className="text-4xl font-bold text-light-text">Find the perfect plan</h2>
                    <p className="text-lg text-medium-text mt-2">Start for free, then grow with us. Simple and transparent pricing.</p>
                </div>
            )}
            <div className="grid md:grid-cols-3 gap-8">
                {PRICING_PLANS.map(plan => (
                    <Card key={plan.name} className={`flex flex-col ${plan.isFeatured ? 'border-brand-primary scale-105' : ''}`}>
                        {plan.isFeatured && <div className="absolute top-0 -translate-y-1/2 left-1/2 -translate-x-1/2 bg-brand-primary text-white px-3 py-1 text-sm font-semibold rounded-full">Most Popular</div>}
                        <h3 className="text-2xl font-bold text-center">{plan.name}</h3>
                        <p className="text-center my-4"><span className="text-5xl font-extrabold">${plan.price}</span><span className="text-medium-text">/mo</span></p>
                        <ul className="space-y-3 mb-8 flex-1">
                            {plan.features.map(feature => (
                                <li key={feature} className="flex items-center gap-3">
                                    <CheckIcon className="w-5 h-5 text-green-400" />
                                    <span className="text-medium-text">{feature}</span>
                                </li>
                            ))}
                        </ul>
                        {profile?.plan === plan.name ? (
                            <Button disabled className="w-full">Current Plan</Button>
                        ) : (
                            <Button variant={plan.isFeatured ? 'primary' : 'secondary'} className="w-full" onClick={() => handleSelectPlan(plan)}>
                                {plan.isFeatured ? 'Get Started Now' : 'Choose Plan'}
                            </Button>
                        )}
                    </Card>
                ))}
            </div>
        </div>
    );
}

// ====== MODALS ======
const PostCreatorModal: React.FC<{
    campaign: CampaignIdea;
    onClose: () => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    brandProfile: BrandProfile;
    userProfile: UserProfile;
    onSchedulePost: (post: Post) => void;
    isLoading: boolean;
    connectedAccounts: Record<SocialPlatform, SocialConnection | null>;
    onImagePreview: (url: string) => void;
    onVideoPreview: (url: string) => void;
}> = ({ campaign, onClose, setLoading, setError, brandProfile, userProfile, onSchedulePost, isLoading, connectedAccounts, onImagePreview, onVideoPreview }) => {
    
    const [postType, setPostType] = useState<'image' | 'video'>('image');
    const [platform, setPlatform] = useState<SocialPlatform>(campaign.platforms[0] || 'Instagram');
    const [caption, setCaption] = useState('');
    const [imagePrompt, setImagePrompt] = useState(campaign.concept);
    const [imageUrl, setImageUrl] = useState('');
    const [videoConcept, setVideoConcept] = useState<VideoConcept | null>(null);
    const [videoUrl, setVideoUrl] = useState('');
    const [schedule, setSchedule] = useState(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16));
    const [isGenerating, setIsGenerating] = useState({ caption: false, image: false, time: false, videoConcept: false, finalVideo: false });
    const [videoGenerationStatus, setVideoGenerationStatus] = useState<string>('');
    const hasVideoAccess = userProfile?.plan === 'Business';

    const handlePostTypeChange = (newType: 'image' | 'video') => {
        if (postType === newType || (newType === 'video' && !hasVideoAccess)) return;

        setPostType(newType);
        
        // Clear state of the other type to avoid stale previews
        if (newType === 'image') {
            setVideoConcept(null);
            setVideoUrl('');
            setVideoGenerationStatus('');
        } else { // newType is 'video'
            setImageUrl('');
            setImagePrompt(campaign.concept); // Reset to original concept
        }
    };

    const handleGenerate = async (type: 'caption' | 'image' | 'time' | 'videoConcept') => {
        setIsGenerating(p => ({ ...p, [type]: true }));
        setError(null);
        try {
            switch (type) {
                case 'caption':
                    setCaption(await generatePostCaption(campaign.concept, platform, brandProfile));
                    break;
                case 'image':
                    setImageUrl(await generatePostImage(imagePrompt));
                    break;
                case 'videoConcept':
                    setVideoUrl(''); // Reset video if concept is regenerated
                    setImageUrl(''); // Reset thumbnail
                    setVideoConcept(await generateVideoConcept(campaign.concept, brandProfile));
                    break;
                case 'time':
                    const timeSuggestion = await getOptimalPostingTime(brandProfile.audience, platform);
                    const d = new Date();
                    const timeParts = timeSuggestion.split(' at ')[1]?.split(':') || ['14', '00'];
                    const hour = parseInt(timeParts[0]) + (timeSuggestion.includes('PM') && parseInt(timeParts[0]) < 12 ? 12 : 0);
                    d.setDate(d.getDate() + (7-d.getDay()+3)%7); // Next Wednesday as an example
                    d.setHours(hour, parseInt(timeParts[1] || '0'), 0, 0);
                    setSchedule(d.toISOString().slice(0, 16));
                    break;
            }
        } catch(e) {
            setError(e instanceof Error ? e.message : `Error generating ${type}.`);
        } finally {
            setIsGenerating(p => ({ ...p, [type]: false }));
        }
    }

    const handleGenerateFinalVideo = async () => {
        if (!videoConcept) return;
        setIsGenerating(p => ({ ...p, finalVideo: true, image: true }));
        setError(null);
        setVideoGenerationStatus('Initializing video generation... This may take several minutes. Please do not close this window.');
        try {
             // Generate video and thumbnail in parallel for efficiency
            const [url, thumbUrl] = await Promise.all([
                generatePostVideo(videoConcept),
                generatePostImage(`A thumbnail image for a video titled: "${videoConcept.title}". Visual style: ${videoConcept.visuals}`)
            ]);
            setVideoUrl(url);
            setImageUrl(thumbUrl); // Set the generated thumbnail
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error generating final video.');
        } finally {
            setIsGenerating(p => ({ ...p, finalVideo: false, image: false }));
            setVideoGenerationStatus('');
        }
    }

    const handleScheduleClick = async () => {
        setError(null);
        if (!connectedAccounts[platform]) {
            setError(`Please connect your ${platform} account in Settings before scheduling a post.`);
            return;
        }

        const newPost: Post = {
            id: crypto.randomUUID(),
            platform,
            caption,
            type: postType,
            imageUrl: imageUrl || `https://picsum.photos/seed/${crypto.randomUUID()}/500/281`,
            videoUrl: videoUrl,
            imagePrompt: postType === 'video' ? videoConcept?.visuals || 'Video Post' : imagePrompt,
            scheduledAt: new Date(schedule).getTime(),
            status: 'Scheduled',
        };
        onSchedulePost(newPost);
    };

    const canSchedule = caption && (postType === 'image' ? imageUrl : videoUrl);
    const isPlatformConnected = !!connectedAccounts[platform];

    return (
        <div className="fixed inset-0 bg-dark-bg/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col relative border-brand-secondary">
                 <button onClick={onClose} className="absolute top-4 right-4 text-medium-text hover:text-light-text">
                    <CloseIcon className="w-6 h-6"/>
                </button>
                <h3 className="text-2xl font-bold mb-1">Create a New Post</h3>
                <p className="text-medium-text mb-6">From campaign: <span className="text-brand-primary font-semibold">{campaign.title}</span></p>

                <div className="flex border-b border-dark-border mb-4">
                    <button onClick={() => handlePostTypeChange('image')} className={`flex-1 py-2 font-semibold flex items-center justify-center gap-2 ${postType === 'image' ? 'text-brand-primary border-b-2 border-brand-primary' : 'text-medium-text'}`}><CampaignIcon className="w-5 h-5"/> Image Post</button>
                    <button onClick={() => handlePostTypeChange('video')} disabled={!hasVideoAccess} className={`flex-1 py-2 font-semibold flex items-center justify-center gap-2 ${postType === 'video' ? 'text-brand-primary border-b-2 border-brand-primary' : 'text-medium-text'} disabled:opacity-50 disabled:cursor-not-allowed`}>
                        <VideoIcon className="w-5 h-5"/> Video Post {!hasVideoAccess && `(Business Plan)`}
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto grid md:grid-cols-2 gap-6 pr-2">
                    {/* Left Side: Form */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-medium-text mb-1">Platform</label>
                            <select value={platform} onChange={e => setPlatform(e.target.value as SocialPlatform)} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary">
                                {['Instagram', 'Facebook', 'TikTok', 'X'].map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </div>

                        <Textarea label="Post Caption" value={caption} onChange={e => setCaption(e.target.value)} />
                        <Button variant="secondary" onClick={() => handleGenerate('caption')} disabled={isGenerating.caption} className="w-full flex justify-center gap-2">
                            {isGenerating.caption ? <Spinner/> : <SparklesIcon className="w-5 h-5"/>}
                            {isGenerating.caption ? 'Generating...' : 'Generate with AI'}
                        </Button>

                        {postType === 'image' && (
                             <>
                                <Textarea label="Image Prompt" value={imagePrompt} onChange={e => setImagePrompt(e.target.value)} />
                                <Button variant="secondary" onClick={() => handleGenerate('image')} disabled={isGenerating.image} className="w-full flex justify-center gap-2">
                                    {isGenerating.image ? <Spinner/> : <SparklesIcon className="w-5 h-5"/>}
                                    {isGenerating.image ? 'Generating...' : 'Generate Image'}
                                </Button>
                             </>
                        )}
                        {postType === 'video' && (
                            <div className="space-y-4 p-4 rounded-lg border border-dark-border bg-dark-bg/50">
                                {!videoConcept ? (
                                    <>
                                        <p className="text-sm text-center text-medium-text">1. Generate a script and concept for your video.</p>
                                        <Button variant="secondary" onClick={() => handleGenerate('videoConcept')} disabled={isGenerating.videoConcept} className="w-full flex justify-center gap-2">
                                            {isGenerating.videoConcept ? <Spinner/> : <SparklesIcon className="w-5 h-5"/>}
                                            {isGenerating.videoConcept ? 'Generating Concept...' : 'Generate Video Concept'}
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <p className="text-sm text-center text-medium-text">2. Concept ready! Now, create the final video.</p>
                                        <Button variant="secondary" onClick={handleGenerateFinalVideo} disabled={isGenerating.finalVideo || !!videoUrl} className="w-full flex justify-center gap-2">
                                            {isGenerating.finalVideo ? <Spinner/> : <VideoIcon className="w-5 h-5"/>}
                                            {isGenerating.finalVideo ? 'Generating Video...' : (videoUrl ? 'Video Generated' : 'Generate Video')}
                                        </Button>
                                    </>
                                )}
                            </div>
                        )}
                        
                    </div>
                    {/* Right Side: Preview & Schedule */}
                    <div className="space-y-4">
                       <h4 className="text-lg font-semibold text-medium-text">Preview</h4>
                       {!isPlatformConnected && (
                           <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 text-sm p-3 rounded-lg text-center">
                                Your <b>{platform}</b> account is not connected. Please go to <b>Settings</b> to connect it before scheduling.
                           </div>
                       )}
                       <div className={`bg-dark-bg p-3 rounded-lg border border-dark-border ${!isPlatformConnected ? 'opacity-50' : ''}`}>
                            <div className="w-full aspect-video bg-black rounded-lg mb-3 flex flex-col overflow-y-auto items-center justify-center text-center">
                                {postType === 'image' && <img src={imageUrl || `https://picsum.photos/seed/${campaign.title}/500/281`} alt="Generated post" className="w-full h-full object-cover cursor-pointer" onClick={() => imageUrl && onImagePreview(imageUrl)} />}
                                {postType === 'video' && (
                                    videoGenerationStatus ? (
                                        <div className="p-4 text-center text-medium-text">
                                            <Spinner />
                                            <p className="mt-4">{videoGenerationStatus}</p>
                                        </div>
                                    )
                                    : videoUrl ? <video src={videoUrl} poster={imageUrl} className="w-full h-full object-contain cursor-pointer" onClick={() => onVideoPreview(videoUrl)} controls autoPlay loop playsInline />
                                    : videoConcept ? (
                                        <div className="p-4 text-left w-full text-sm">
                                            <h5 className="font-bold text-brand-primary">{videoConcept.title}</h5>
                                            <p className="mt-2"><strong className="text-medium-text">Hook:</strong> {videoConcept.hook}</p>
                                            <p className="mt-2"><strong className="text-medium-text">Script:</strong> {videoConcept.script}</p>
                                        </div>
                                    )
                                    : <div className="p-4 text-medium-text"><VideoIcon className="w-10 h-10 mx-auto mb-2"/>Your video will be generated here.</div>
                                )}
                            </div>
                            <p className="text-sm text-light-text line-clamp-3 px-1">{caption || "Your generated caption will appear here..."}</p>
                       </div>
                       
                        <div>
                            <label className="block text-sm font-medium text-medium-text mb-1">Schedule Time</label>
                            <div className="flex gap-2">
                                <input type="datetime-local" value={schedule} onChange={e => setSchedule(e.target.value)} className="flex-grow w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary" />
                                <Button variant="secondary" onClick={() => handleGenerate('time')} disabled={isGenerating.time} aria-label="Suggest optimal time">
                                    {isGenerating.time ? <Spinner/> : <SparklesIcon className="w-5 h-5"/>}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-6 pt-6 border-t border-dark-border flex justify-end gap-4">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleScheduleClick} disabled={!canSchedule || isLoading}>Schedule Post</Button>
                </div>
            </Card>
        </div>
    );
};


export default AuthGate;