import React, { useState } from 'react';
import { Calendar, Clock, MessageSquare, Edit, Trash2, Play, Pause, Eye, Facebook, Send, RotateCcw, History } from 'lucide-react';
import { Post, FacebookUser, FacebookPage } from '../types';
import PostComposer from './PostComposer';
import { FacebookAuthService } from '../utils/FacebookAuthService';
import { convertFromUTC, getLocalTimezone, convertToUTC } from '../utils/timezones';
import { reschedulePost, validateScheduleTime } from '../utils/scheduler';
import { getFacebookThemeId } from '../utils/backgroundStyles';
import { supabase } from '../lib/supabase';

interface ScheduledPostsProps {
  posts: Post[];
  onUpdatePost: (postId: string, updatedPost: Partial<Post>) => void;
  onDeletePost: (postId: string) => void;
  facebookUser?: FacebookUser | null;
  selectedFacebookPage?: FacebookPage | null;
}

// Add this helper function to show comment status
const getCommentStatusInfo = (post: Post) => {
  if (post.status !== 'published' || !post.comments.length) return null;
  
  const now = new Date();
  const publishedComments = post.comments.filter(comment => 
    new Date(comment.scheduledTime) <= now
  );
  const pendingComments = post.comments.filter(comment => 
    new Date(comment.scheduledTime) > now
  );
  
  return {
    published: publishedComments.length,
    pending: pendingComments.length,
    total: post.comments.length
  };
};
export default function ScheduledPosts({ 
  posts, 
  onUpdatePost, 
  onDeletePost, 
  facebookUser, 
  selectedFacebookPage 
}: ScheduledPostsProps) {
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'draft' | 'published' | 'failed'>('all');
  const [sortBy, setSortBy] = useState<'scheduledTime' | 'createdAt'>('scheduledTime');
  const [publishingPosts, setPublishingPosts] = useState<Set<string>>(new Set());
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [reschedulingPost, setReschedulingPost] = useState<string | null>(null);

  const userTimezone = localStorage.getItem('selectedTimezone') || getLocalTimezone();

  const facebookAuth = FacebookAuthService.getInstance(import.meta.env.VITE_FACEBOOK_APP_ID || '725793530350059');

  const filteredPosts = posts
    .filter(post => filter === 'all' || post.status === filter)
    .sort((a, b) => {
      if (sortBy === 'scheduledTime') {
        // For scheduled time, show upcoming posts first (earliest first)
        const aTime = new Date(a.scheduledTime).getTime();
        const bTime = new Date(b.scheduledTime).getTime();
        return aTime - bTime;
      } else {
        // For created date, show newest first (latest first)
        const aTime = new Date(a.createdAt).getTime();
        const bTime = new Date(b.createdAt).getTime();
        return bTime - aTime;
      }
    });

  const getStatusColor = (status: Post['status']) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-100 text-blue-800';
      case 'published':
        return 'bg-green-100 text-green-800';
      case 'draft':
        return 'bg-yellow-100 text-yellow-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: Post['status']) => {
    switch (status) {
      case 'scheduled':
        return <Clock className="w-4 h-4" />;
      case 'published':
        return <Play className="w-4 h-4" />;
      case 'draft':
        return <Pause className="w-4 h-4" />;
      case 'failed':
        return <Trash2 className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const handleEditPost = (post: Post) => {
    setEditingPost(post);
  };

  const handleUpdatePost = (updatedPost: Post) => {
    onUpdatePost(updatedPost.id, updatedPost);
    setEditingPost(null);
  };

  const handleDeletePost = (postId: string) => {
    if (window.confirm('Are you sure you want to delete this post? This action cannot be undone.')) {
      onDeletePost(postId);
    }
  };

  const handleReschedulePost = (post: Post) => {
    // Get minimum time in user's timezone
    const now = new Date();
    const minTimeUTC = new Date(now.getTime() + 60000);
    const minTimeLocal = convertFromUTC(minTimeUTC.toISOString(), userTimezone).slice(0, 16);
    
    const newTime = prompt(`Enter new schedule time in your timezone (${userTimezone}):\nFormat: YYYY-MM-DDTHH:MM\nMinimum time: ${minTimeLocal}`);
    if (!newTime) return;
    
    try {
      const utcTime = convertToUTC(newTime, userTimezone);
      if (!validateScheduleTime(utcTime)) {
        alert(`Cannot schedule post in the past. Please select a time at least 1 minute from now in your timezone (${userTimezone}).`);
        return;
      }
      
      const rescheduledPost = reschedulePost(post, utcTime);
      onUpdatePost(post.id, rescheduledPost);
      alert(`Post rescheduled successfully for ${new Date(newTime + ':00').toLocaleString()} (${userTimezone})`);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to reschedule post');
    }
  };

  const moveToHistory = (post: Post) => {
    onUpdatePost(post.id, { 
      status: 'draft',
      updatedAt: new Date().toISOString()
    });
  };

  const handlePublishPost = async (post: Post) => {
    if (!facebookUser || !selectedFacebookPage) {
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

  const isPostOverdue = (post: Post) => {
    // Consider posts overdue if they're more than 1 minute past scheduled time
    return post.status === 'scheduled' && new Date(post.scheduledTime) < new Date(Date.now() - 60000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Scheduled Posts</h2>
            <p className="text-gray-600 mt-1">Manage your scheduled Facebook posts and follow-up comments</p>
          </div>
          
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
            {/* Filter */}
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Posts</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Drafts</option>
              <option value="published">Published</option>
              <option value="failed">Failed</option>
            </select>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="scheduledTime">By Schedule Time</option>
              <option value="createdAt">By Created Date</option>
            </select>
          </div>
        </div>
      </div>

      {/* Posts List */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No posts found</h3>
          <p className="text-gray-600">
            {filter === 'all' 
              ? "You haven't created any posts yet. Create your first post to get started!"
              : `No ${filter} posts found. Try adjusting your filter.`
            }
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => (
            <div 
              key={post.id} 
              className={`bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow ${
                isPostOverdue(post) ? 'border-red-200 bg-red-50' : ''
              }`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(post.status)}`}>
                    {getStatusIcon(post.status)}
                    <span className="capitalize">{post.status}</span>
                  </span>
                  
                  {isPostOverdue(post) && (
                    <span className="bg-red-100 text-red-800 px-2.5 py-1 rounded-full text-xs font-medium">
                      Overdue
                    </span>
                  )}
                  
                  {post.comments.length > 0 && (
                    <span className="bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full text-xs font-medium flex items-center space-x-1">
                      <MessageSquare className="w-3 h-3" />
                      <span>{post.comments.length} comment{post.comments.length !== 1 ? 's' : ''}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleEditPost(post)}
                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Edit post"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleReschedulePost(post)}
                    className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                    title="Reschedule post"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => moveToHistory(post)}
                    className="p-2 text-gray-400 hover:text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                    title="Move to history"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  {post.status === 'scheduled' && facebookUser && selectedFacebookPage && (
                    <button
                      onClick={() => handlePublishPost(post)}
                      disabled={publishingPosts.has(post.id)}
                      className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Publish now"
                    >
                      {publishingPosts.has(post.id) ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {(post.status === 'draft' || post.status === 'failed') && facebookUser && selectedFacebookPage && (
                    <button
                      onClick={() => handlePublishPost(post)}
                      disabled={publishingPosts.has(post.id)}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Publish now"
                    >
                      {publishingPosts.has(post.id) ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleDeletePost(post.id)}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <p className="text-gray-900 leading-relaxed">{post.content}</p>
                {post.mediaFiles && post.mediaFiles.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2 max-w-md">
                    {post.mediaFiles.slice(0, 4).map((file) => (
                      <div key={file.id} className="relative">
                        {file.type === 'image' ? (
                          <img
                            src={file.url}
                            alt="Media"
                            className="w-full h-24 object-cover rounded-lg border border-gray-200"
                          />
                        ) : (
                          <div className="w-full h-24 bg-gray-800 rounded-lg flex items-center justify-center">
                            <div className="text-white text-center">
                              <div className="w-6 h-6 mx-auto mb-1 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                                <div className="w-0 h-0 border-l-2 border-l-white border-y-2 border-y-transparent ml-0.5"></div>
                              </div>
                              <p className="text-xs">Video</p>
                            </div>
                          </div>
                        )}
                        {post.mediaFiles.length > 4 && file === post.mediaFiles[3] && (
                          <div className="absolute inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center">
                            <span className="text-white font-medium text-sm">+{post.mediaFiles.length - 4}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {post.backgroundStyle && (
                  <div 
                    className="mt-3 rounded-lg p-4"
                    style={{ 
                      background: post.backgroundStyle.background || 'white',
                      backgroundSize: (post.backgroundStyle.background || '').includes('url(') ? 'cover' : 'auto',
                      backgroundPosition: 'center',
                      backgroundRepeat: 'no-repeat'
                    }}
                  >
                    <p style={{ color: post.backgroundStyle.textColor || 'white' }} className="font-medium">
                      Background: {post.backgroundStyle.name}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-sm text-gray-600 space-y-2 sm:space-y-0">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-1">
                    <Calendar className="w-4 h-4" />
                    <span>
                      Scheduled: {new Date(convertFromUTC(post.scheduledTime, userTimezone) + ':00').toLocaleDateString()} at{' '}
                      {new Date(convertFromUTC(post.scheduledTime, userTimezone) + ':00').toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })} ({userTimezone})
                    </span>
                  </div>
                </div>
                
                <div className="text-xs text-gray-500">
                  Created: {new Date(post.createdAt).toLocaleDateString()}
                  {post.updatedAt !== post.createdAt && (
                    <span> • Updated: {new Date(post.updatedAt).toLocaleDateString()}</span>
                  )}
                </div>
              </div>

              {/* Follow-up Comments Preview */}
              {post.comments.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-gray-700">Follow-up Comments:</h4>
                    {post.status === 'published' && (() => {
                      const commentStatus = getCommentStatusInfo(post);
                      return commentStatus && (
                        <div className="flex items-center space-x-2 text-xs">
                          {commentStatus.published > 0 && (
                            <span className="bg-green-100 text-green-800 px-2 py-1 rounded">
                              {commentStatus.published} published
                            </span>
                          )}
                          {commentStatus.pending > 0 && (
                            <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">
                              {commentStatus.pending} pending
                            </span>
                          )}
                          {commentStatus.total > 0 && (
                            <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs">
                              Total: {commentStatus.total}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="space-y-2">
                    {post.comments.slice(0, 2).map((comment, index) => (
                      <div key={comment.id} className="bg-gray-50 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-blue-600">
                            Comment {index + 1}
                          </span>
                          <div className="flex items-center space-x-2">
                            <span className="text-xs text-gray-500">
                              +{comment.delay} min{comment.delay !== 1 ? 's' : ''} 
                              {index === 0 && post.status === 'published' && (
                                <span className="text-blue-600">(min 10s)</span>
                              )}
                            </span>
                            {post.status === 'published' && (
                              <span className={`text-xs px-2 py-0.5 rounded ${
                                new Date(comment.scheduledTime) <= new Date()
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {new Date(comment.scheduledTime) <= new Date() ? 'Published' : 'Pending'}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 line-clamp-2">{comment.text}</p>
                      </div>
                    ))}
                    {post.comments.length > 2 && (
                      <div className="text-center">
                        <span className="text-xs text-gray-500">
                          +{post.comments.length - 2} more comment{post.comments.length - 2 !== 1 ? 's' : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Facebook Page Info */}
              {post.pageName && (
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <div className="flex items-center space-x-2 text-sm text-blue-600">
                    <Facebook className="w-4 h-4" />
                    <span>Will post to: <strong>{post.pageName}</strong></span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Edit Post Modal */}
      {editingPost && (
        <PostComposer
          post={editingPost}
          onSave={handleUpdatePost}
          onClose={() => setEditingPost(null)}
          facebookUser={facebookUser}
          selectedFacebookPage={selectedFacebookPage}
        />
      )}
    </div>
  );
}