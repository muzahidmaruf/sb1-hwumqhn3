import React, { useState } from 'react';
import { Calendar as CalendarIcon, Clock, MessageSquare, Plus, Settings, Home, BarChart3, Facebook, Users, Globe } from 'lucide-react';
import { AuthProvider, useAuth } from './components/AuthProvider';
import AuthModal from './components/AuthModal';
import UserMenu from './components/UserMenu';
import Dashboard from './components/Dashboard';
import PostComposer from './components/PostComposer';
import ScheduledPosts from './components/ScheduledPosts';
import Calendar from './components/Calendar';
import FacebookLoginButton from './components/FacebookLoginButton';
import CollectionManager from './components/CollectionManager';
import { Post, FacebookUser, FacebookPage, Collection } from './types';
import { PostScheduler } from './utils/scheduler';
import { getLocalTimezone, convertFromUTC } from './utils/timezones';
import { getUserPosts, savePostToSupabase, updatePostInSupabase, deletePostFromSupabase } from './utils/supabaseHelpers';

function AppContent() {
  // All hooks must be called at the top level, before any early returns
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [facebookUser, setFacebookUser] = useState<FacebookUser | null>(null);
  const [selectedFacebookPage, setSelectedFacebookPage] = useState<FacebookPage | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const facebookAppId = import.meta.env.VITE_FACEBOOK_APP_ID || '725793530350059';
  
  // Real-time clock state
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedTimezone, setSelectedTimezone] = useState(() => {
    const saved = localStorage.getItem('selectedTimezone');
    return saved || getLocalTimezone();
  });

  // Update current time every second
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Load posts from Supabase when user is authenticated
  React.useEffect(() => {
    if (user && !loadingPosts) {
      loadUserPosts();
    } else if (!user) {
      // Clear posts when user logs out
      setPosts([]);
    }
  }, [user]);

  const loadUserPosts = async () => {
    try {
      setLoadingPosts(true);
      console.log('Loading posts from Supabase...');
      const userPosts = await getUserPosts();
      setPosts(userPosts);
      console.log(`Loaded ${userPosts.length} posts from Supabase`);
    } catch (error) {
      console.error('Error loading posts from Supabase:', error);
      // Don't show error to user, just log it
    } finally {
      setLoadingPosts(false);
    }
  };

  // Load collections from localStorage (keeping existing behavior for now)
  React.useEffect(() => {
    try {
      const savedCollections = localStorage.getItem('socialSchedulerCollections');
      if (savedCollections) {
        setCollections(JSON.parse(savedCollections));
      }
    } catch (error) {
      console.error('Error loading collections from localStorage:', error);
    }
  }, []);

  // Get current time in selected timezone
  const getCurrentTimeInTimezone = React.useMemo(() => {
    const utcTime = currentTime.toISOString();
    const localTime = convertFromUTC(utcTime, selectedTimezone);
    return new Date(localTime + ':00');
  }, [currentTime, selectedTimezone]);

  // Format current time for display
  const getCurrentTimeDisplay = React.useMemo(() => {
    return getCurrentTimeInTimezone.toLocaleString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }, [getCurrentTimeInTimezone]);

  // Save collections to localStorage whenever collections change
  React.useEffect(() => {
    try {
      localStorage.setItem('socialSchedulerCollections', JSON.stringify(collections));
    } catch (error) {
      console.error('Error saving collections to localStorage:', error);
    }
  }, [collections]);

  // Initialize auto-publisher
  React.useEffect(() => {
    const scheduler = PostScheduler.getInstance();
    
    // Listen for auto-published posts and failures
    const handlePostPublished = (event: CustomEvent) => {
      const { postId } = event.detail;
      setPosts(prevPosts => 
        prevPosts.map(post => 
          post.id === postId 
            ? { ...post, status: 'published', updatedAt: new Date().toISOString() }
            : post
        )
      );
      console.log(`Post ${postId} was auto-published successfully`);
    };
    
    const handlePostPublishFailed = (event: CustomEvent) => {
      const { postId, error } = event.detail;
      setPosts(prevPosts => 
        prevPosts.map(post => 
          post.id === postId 
            ? { ...post, status: 'failed', updatedAt: new Date().toISOString() }
            : post
        )
      );
      console.error(`Post ${postId} failed to auto-publish:`, error);
    };
    
    const handleCommentPublished = (event: CustomEvent) => {
      const { postId, commentId, facebookPostId } = event.detail;
      console.log(`Comment ${commentId} published successfully for post ${postId} on Facebook post ${facebookPostId}`);
    };
    
    const handleCommentPublishFailed = (event: CustomEvent) => {
      const { postId, commentId, error } = event.detail;
      console.error(`Comment ${commentId} failed to publish for post ${postId}:`, error);
    };
    
    window.addEventListener('postPublished', handlePostPublished as EventListener);
    window.addEventListener('postPublishFailed', handlePostPublishFailed as EventListener);
    window.addEventListener('commentPublished', handleCommentPublished as EventListener);
    window.addEventListener('commentPublishFailed', handleCommentPublishFailed as EventListener);
    
    return () => {
      window.removeEventListener('postPublished', handlePostPublished as EventListener);
      window.removeEventListener('postPublishFailed', handlePostPublishFailed as EventListener);
      window.removeEventListener('commentPublished', handleCommentPublished as EventListener);
      window.removeEventListener('commentPublishFailed', handleCommentPublishFailed as EventListener);
      scheduler.stopAutoPublisher();
    };
  }, []);

  // Show loading screen while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Show auth modal if user is not signed in
  if (!user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <button
          onClick={() => setShowAuthModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-8 py-3 rounded-lg transition-colors"
        >
          Get Started
        </button>

        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      </div>
    );
  }

  const addPost = async (post: Post) => {
    try {
      console.log('Adding new post:', post);
      const savedPost = await savePostToSupabase(post);
      setPosts(prevPosts => [...prevPosts, savedPost]);
      console.log('Post added successfully:', savedPost.id);
    } catch (error) {
      console.error('Error adding post:', error);
      alert(`Failed to save post: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const updatePost = async (postId: string, updatedPost: Partial<Post>) => {
    try {
      console.log('Updating post:', postId, updatedPost);
      await updatePostInSupabase(postId, updatedPost);
      // Reload all posts from Supabase to ensure local state is fully synchronized
      await loadUserPosts();
      console.log('Post updated successfully:', postId);
    } catch (error) {
      console.error('Error updating post:', error);
      alert(`Failed to update post: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const deletePost = async (postId: string) => {
    try {
      console.log('Deleting post:', postId);
      await deletePostFromSupabase(postId);
      setPosts(prevPosts => prevPosts.filter(post => post.id !== postId));
      console.log('Post deleted successfully:', postId);
    } catch (error) {
      console.error('Error deleting post:', error);
      alert(`Failed to delete post: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleUserChange = (user: FacebookUser | null) => {
    setFacebookUser(user);
    if (!user) {
      setSelectedFacebookPage(null);
    }
  };

  const handlePageSelect = (page: FacebookPage | null) => {
    setSelectedFacebookPage(page);
  };

  const createCollection = (collectionData: Omit<Collection, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newCollection: Collection = {
      ...collectionData,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setCollections([...collections, newCollection]);
  };

  const updateCollection = (id: string, updates: Partial<Collection>) => {
    setCollections(collections.map(collection =>
      collection.id === id ? { ...collection, ...updates, updatedAt: new Date().toISOString() } : collection
    ));
  };

  const deleteCollection = (id: string) => {
    if (window.confirm('Are you sure you want to delete this collection? This action cannot be undone.')) {
      setCollections(collections.filter(collection => collection.id !== id));
    }
  };

  const addPostToCollection = (collectionId: string, post: Post) => {
    setCollections(collections.map(collection =>
      collection.id === collectionId
        ? { ...collection, posts: [...collection.posts, post], updatedAt: new Date().toISOString() }
        : collection
    ));
  };

  const navigation = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'scheduled', label: 'Scheduled Posts', icon: CalendarIcon },
    { id: 'calendar', label: 'Calendar View', icon: CalendarIcon },
    { id: 'collections', label: 'Collections', icon: Users },
    { id: 'facebook', label: 'Facebook Account', icon: Facebook },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">SocialScheduler</h1>
                <p className="text-sm text-gray-500">Facebook Post Manager</p>
              </div>
              <div className="flex items-center space-x-2 text-sm">
                <Globe className="w-4 h-4 text-blue-600" />
                <span className="text-gray-600">{selectedTimezone}</span>
                <span className="font-mono text-blue-600">{getCurrentTimeDisplay}</span>
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <UserMenu />
              <button
                onClick={() => {
                  setIsComposerOpen(true);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md flex items-center space-x-1 transition-colors text-sm"
              >
                <Plus className="w-3 h-3" />
                <span>New Post</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Navigation */}
          <aside className="lg:w-64">
            <nav className="bg-white rounded-xl border border-gray-200 p-4">
              <ul className="space-y-2">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                          activeTab === item.id
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="font-medium">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Main Content */}
          <main className="flex-1">
            {activeTab === 'dashboard' && (
              <Dashboard 
                posts={posts} 
                onOpenComposer={() => setIsComposerOpen(true)}
                facebookUser={facebookUser}
                selectedFacebookPage={selectedFacebookPage}
                onUpdatePost={updatePost}
              />
            )}
            {activeTab === 'scheduled' && (
              <ScheduledPosts 
                posts={posts}
                onUpdatePost={updatePost}
                onDeletePost={deletePost}
                facebookUser={facebookUser}
                selectedFacebookPage={selectedFacebookPage}
              />
            )}
            {activeTab === 'calendar' && (
              <Calendar 
                posts={posts}
                onUpdatePost={updatePost}
                onDeletePost={deletePost}
                onOpenComposer={() => setIsComposerOpen(true)}
                facebookUser={facebookUser}
                selectedFacebookPage={selectedFacebookPage}
              />
            )}
            {activeTab === 'collections' && (
              <CollectionManager
                collections={collections}
                onCreateCollection={createCollection}
                onUpdateCollection={updateCollection}
                onDeleteCollection={deleteCollection}
                onAddPostToCollection={addPostToCollection}
                facebookUser={facebookUser}
                selectedFacebookPage={selectedFacebookPage}
              />
            )}
            {activeTab === 'facebook' && (
              <div className="bg-white rounded-xl border border-gray-200 p-8">
                <div className="max-w-md mx-auto">
                  <div className="text-center mb-6">
                    <Facebook className="w-16 h-16 text-blue-600 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Facebook Integration</h3>
                    <p className="text-gray-600">Connect your Facebook account to start posting</p>
                  </div>
                  
                  <FacebookLoginButton 
                    appId={facebookAppId}
                    onUserChange={handleUserChange}
                    onPageSelect={handlePageSelect}
                    selectedPage={selectedFacebookPage}
                  />
                  
                  {!facebookUser && (
                    <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-medium text-blue-900 mb-2">Setup Instructions:</h4>
                      <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                        <li>Create a Facebook App at <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="underline">developers.facebook.com</a></li>
                        <li>Add "Facebook Login" product to your app</li>
                        <li>In Facebook Login settings, add these Valid OAuth Redirect URIs:</li>
                        <li className="ml-4 font-mono text-xs bg-white p-2 rounded border">
                          https://localhost:5173/<br/>
                          https://your-domain.netlify.app/
                        </li>
                        <li>In Basic Settings, add your domain to "App Domains"</li>
                        <li>Replace the App ID in your environment variables</li>
                        <li>For production: Submit app for review to enable public access</li>
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            )}
            {activeTab === 'analytics' && (
              <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
                <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Analytics Coming Soon</h3>
                <p className="text-gray-600">Track your post performance and engagement metrics.</p>
              </div>
            )}
            {activeTab === 'settings' && (
              <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
                <Settings className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Settings</h3>
                <p className="text-gray-600">Configure your Facebook account and posting preferences.</p>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Post Composer Modal */}
      {isComposerOpen && (
        <PostComposer
          onSave={addPost}
          onClose={() => {
            setIsComposerOpen(false);
          }}
          facebookUser={facebookUser}
          selectedFacebookPage={selectedFacebookPage}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;