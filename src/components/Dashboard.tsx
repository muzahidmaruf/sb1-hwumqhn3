import React from 'react';
import { Calendar, Clock, MessageSquare, Plus, TrendingUp, Users, Target, Globe, Send } from 'lucide-react';
import { Post } from '../types';
import { FacebookAuthService } from '../utils/FacebookAuthService';
import { getFacebookThemeId } from '../utils/backgroundStyles';
import { convertFromUTC, getLocalTimezone } from '../utils/timezones';
import { supabase } from '../lib/supabase';

interface DashboardProps {
  posts: Post[];
  onOpenComposer: () => void;
  facebookUser?: any;
  selectedFacebookPage?: any;
  onUpdatePost?: (postId: string, updatedPost: Partial<Post>) => void;
}

export default function Dashboard({ posts, onOpenComposer, facebookUser, selectedFacebookPage, onUpdatePost }: DashboardProps) {
  const [currentTime, setCurrentTime] = React.useState(new Date());
  const [publishingPosts, setPublishingPosts] = React.useState<Set<string>>(new Set());
  const userTimezone = localStorage.getItem('selectedTimezone') || getLocalTimezone();
  const facebookAuth = FacebookAuthService.getInstance(import.meta.env.VITE_FACEBOOK_APP_ID || '725793530350059');

  // Update current time every second
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Get current time in user's timezone
  const getCurrentTimeInTimezone = React.useMemo(() => {
    const utcTime = currentTime.toISOString();
    const localTime = convertFromUTC(utcTime, userTimezone);
    return new Date(localTime + ':00');
  }, [currentTime, userTimezone]);

  const scheduledPosts = posts.filter(post => post.status === 'scheduled');
  const publishedPosts = posts.filter(post => post.status === 'published');
  const draftPosts = posts.filter(post => post.status === 'draft');

  const totalComments = posts.reduce((acc, post) => acc + post.comments.length, 0);


  const stats = [
    {
      label: 'Scheduled Posts',
      value: scheduledPosts.length,
      icon: Calendar,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      label: 'Published Posts',
      value: publishedPosts.length,
      icon: TrendingUp,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      label: 'Draft Posts',
      value: draftPosts.length,
      icon: Clock,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50',
    },
    {
      label: 'Follow-up Comments',
      value: totalComments,
      icon: MessageSquare,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
  ];

  const upcomingPosts = scheduledPosts
    .sort((a, b) => new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime())
    .slice(0, 3);

  const handlePublishPost = async (post: Post) => {
    if (!facebookUser || !selectedFacebookPage || !onUpdatePost) {
      alert('Please connect your Facebook account and select a page to publish posts. Go to the Facebook Account tab to set this up.');
      return;
    }

    if (publishingPosts.has(post.id)) return;

    setPublishingPosts(prev => new Set(prev).add(post.id));

    try {
      let mediaIds: string[] = [];

      // Upload media files if any
      if (post.mediaFiles && post.mediaFiles.length > 0) {
        console.log(`Processing ${post.mediaFiles.length} media files for publishing...`);
        for (const mediaFile of post.mediaFiles) {
          try {
            let fileToUpload: File;
            
            if (mediaFile.file && mediaFile.file instanceof File) {
              // File is still in memory (same session)
              fileToUpload = mediaFile.file;
              console.log(`Using in-memory file: ${mediaFile.fileName}`);
            } else if (mediaFile.supabasePath) {
              // Download from Supabase Storage
              console.log(`Downloading ${mediaFile.fileName} from Supabase Storage...`);
              
              const { data: fileData, error: downloadError } = await supabase.storage
                .from('media-files')
                .download(mediaFile.supabasePath);
              
              if (downloadError) {
                console.error('Supabase download error:', downloadError);
                throw new Error(`Failed to download ${mediaFile.fileName} from storage: ${downloadError.message}`);
              }
              
              // Reconstruct File object with proper MIME type
              const mimeType = mediaFile.mimeType || (mediaFile.type === 'video' ? 'video/mp4' : 'image/jpeg');
              fileToUpload = new File([fileData], mediaFile.fileName, { type: mimeType });
              console.log(`Successfully reconstructed File object for ${mediaFile.fileName} with type ${mimeType}`);
            } else {
              console.error('No file data available for media file:', mediaFile);
              throw new Error(`No file data available for ${mediaFile.fileName}. File may have been lost.`);
            }
            
            const mediaId = await facebookAuth.uploadMedia(
              fileToUpload,
              selectedFacebookPage.access_token,
              selectedFacebookPage.id
            );
            mediaIds.push(mediaId);
            console.log(`Successfully uploaded: ${mediaFile.fileName} -> ${mediaId}`);
          } catch (error) {
            console.error('Error uploading media:', error);
            throw new Error(`Failed to upload ${mediaFile.fileName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
      }

      // Publish the post
      console.log('Publishing post to Facebook with content:', post.content.substring(0, 100) + '...');
      await facebookAuth.publishPost(
        post.content,
        selectedFacebookPage.access_token,
        selectedFacebookPage.id,
        mediaIds.length > 0 ? mediaIds : undefined,
        post.backgroundStyle?.facebookThemeId
      );

      // Update post status to published
      onUpdatePost(post.id, {
        status: 'published',
        updatedAt: new Date().toISOString()
      });

      console.log('Post published successfully:', post.id);
    } catch (error) {
      console.error('Error publishing post:', error);
      
      // Provide detailed error information
      let errorMessage = 'Failed to publish post';
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      
      onUpdatePost(post.id, {
        status: 'failed',
        updatedAt: new Date().toISOString()
      });
      
      alert(`Failed to publish post: ${errorMessage}\n\nPlease check:\n1. Your Facebook connection is active\n2. You have proper permissions for the selected page\n3. The post content meets Facebook's guidelines`);
    } finally {
      setPublishingPosts(prev => {
        const newSet = new Set(prev);
        newSet.delete(post.id);
        return newSet;
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-8 text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold mb-2">Welcome to SocialScheduler</h2>
            <p className="text-blue-100">Manage your Facebook posts and follow-up comments with ease.</p>
          </div>
          <div className="text-right">
            <div className="flex items-center space-x-2 text-blue-100 mb-1">
              <Globe className="w-4 h-4" />
              <span className="text-sm">{userTimezone}</span>
            </div>
            <div className="text-xl font-mono font-bold">
              {getCurrentTimeInTimezone.toLocaleString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
              })}
            </div>
            <div className="flex items-center justify-end space-x-1 mt-1">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-xs text-blue-200">Live</span>
            </div>
          </div>
        </div>
        <button
          onClick={onOpenComposer}
          className="bg-white text-blue-600 px-6 py-2.5 rounded-lg hover:bg-gray-50 transition-colors font-medium flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Your First Post</span>
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.bgColor} rounded-lg p-3`}>
                  <Icon className={`w-6 h-6 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upcoming Posts */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">Upcoming Posts</h3>
            <Calendar className="w-5 h-5 text-gray-400" />
          </div>
          
          {upcomingPosts.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No upcoming posts scheduled</p>
              <button
                onClick={onOpenComposer}
                className="text-blue-600 hover:text-blue-700 font-medium mt-2"
              >
                Schedule a post
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingPosts.map((post) => (
                <div key={post.id} className="border border-gray-100 rounded-lg p-4">
                  <p className="text-sm text-gray-900 mb-2 line-clamp-2">{post.content}</p>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-gray-500">
                      {new Date(convertFromUTC(post.scheduledTime, userTimezone) + ':00').toLocaleDateString()} at{' '}
                      {new Date(convertFromUTC(post.scheduledTime, userTimezone) + ':00').toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })} ({userTimezone})
                    </span>
                    {post.comments.length > 0 && (
                      <span className="text-blue-600 text-xs bg-blue-50 px-2 py-1 rounded">
                        {post.comments.length} comment{post.comments.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  {facebookUser && selectedFacebookPage && onUpdatePost && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => handlePublishPost(post)}
                        disabled={publishingPosts.has(post.id)}
                        className="text-xs bg-green-100 hover:bg-green-200 text-green-700 px-3 py-1 rounded-full flex items-center space-x-1 transition-colors disabled:opacity-50"
                        title="Publish now"
                      >
                        {publishingPosts.has(post.id) ? (
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-green-600"></div>
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                        <span>{publishingPosts.has(post.id) ? 'Publishing...' : 'Publish Now'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">Quick Actions</h3>
          <div className="space-y-4">
            <button
              onClick={onOpenComposer}
              className="w-full bg-blue-50 hover:bg-blue-100 text-blue-700 p-4 rounded-lg text-left transition-colors group"
            >
              <div className="flex items-center space-x-3">
                <Plus className="w-5 h-5" />
                <div>
                  <p className="font-medium">Create New Post</p>
                  <p className="text-sm text-blue-600">Schedule a post with follow-up comments</p>
                </div>
              </div>
            </button>
            
            <button className="w-full bg-gray-50 hover:bg-gray-100 text-gray-700 p-4 rounded-lg text-left transition-colors">
              <div className="flex items-center space-x-3">
                <Users className="w-5 h-5" />
                <div>
                  <p className="font-medium">Audience Insights</p>
                  <p className="text-sm text-gray-600">Analyze your audience engagement</p>
                </div>
              </div>
            </button>
            
            <button className="w-full bg-gray-50 hover:bg-gray-100 text-gray-700 p-4 rounded-lg text-left transition-colors">
              <div className="flex items-center space-x-3">
                <Target className="w-5 h-5" />
                <div>
                  <p className="font-medium">Content Templates</p>
                  <p className="text-sm text-gray-600">Use pre-made post templates</p>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}