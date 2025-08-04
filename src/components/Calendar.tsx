import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, Clock, MessageSquare, Edit, Trash2, Send } from 'lucide-react';
import { Post } from '../types';
import PostComposer from './PostComposer';
import { FacebookAuthService } from '../utils/FacebookAuthService';
import { getFacebookThemeId } from '../utils/backgroundStyles';
import { convertFromUTC, getLocalTimezone } from '../utils/timezones';
import { supabase } from '../lib/supabase';

interface CalendarProps {
  posts: Post[];
  onUpdatePost: (postId: string, updatedPost: Partial<Post>) => void;
  onDeletePost: (postId: string) => void;
  onOpenComposer: () => void;
  facebookUser?: FacebookUser | null;
  selectedFacebookPage?: FacebookPage | null;
}

export default function Calendar({ posts, onUpdatePost, onDeletePost, onOpenComposer, facebookUser, selectedFacebookPage }: CalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [publishingPosts, setPublishingPosts] = useState<Set<string>>(new Set());

  const userTimezone = localStorage.getItem('selectedTimezone') || getLocalTimezone();
  const facebookAuth = FacebookAuthService.getInstance(import.meta.env.VITE_FACEBOOK_APP_ID || '725793530350059');

  const today = new Date();
  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  // Get first day of month and number of days
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
  const firstDayWeekday = firstDayOfMonth.getDay();
  const daysInMonth = lastDayOfMonth.getDate();

  // Generate calendar days
  const calendarDays = [];
  
  // Add empty cells for days before month starts
  for (let i = 0; i < firstDayWeekday; i++) {
    calendarDays.push(null);
  }
  
  // Add days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(new Date(currentYear, currentMonth, day));
  }

  // Get posts for a specific date
  const getPostsForDate = (date: Date) => {
    if (!Array.isArray(posts)) {
      return [];
    }
    return posts.filter(post => {
      const localScheduledTime = convertFromUTC(post.scheduledTime, userTimezone) + ':00';
      const postDate = new Date(localScheduledTime);
      return postDate.toDateString() === date.toDateString();
    });
  };

  // Navigate months
  const previousMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(new Date());
  };

  const handleEditPost = (post: Post) => {
    setEditingPost(post);
  };

  const handleUpdatePost = (updatedPost: Post) => {
    onUpdatePost(updatedPost.id, updatedPost);
    setEditingPost(null);
  };

  const handleDeletePost = (postId: string) => {
    if (window.confirm('Are you sure you want to delete this post?')) {
      onDeletePost(postId);
    }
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

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getStatusColor = (status: Post['status']) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-500';
      case 'published':
        return 'bg-green-500';
      case 'draft':
        return 'bg-yellow-500';
      case 'failed':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const selectedDatePosts = selectedDate ? getPostsForDate(selectedDate) : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Calendar View</h2>
            <p className="text-gray-600 mt-1">View and manage your scheduled posts by date</p>
          </div>
          
          <div className="flex items-center space-x-3">
            <button
              onClick={goToToday}
              className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            >
              Today
            </button>
            <button
              onClick={onOpenComposer}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>New Post</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6">
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">
              {monthNames[currentMonth]} {currentYear}
            </h3>
            <div className="flex items-center space-x-2">
              <button
                onClick={previousMonth}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={nextMonth}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
            </div>
          </div>

          {/* Day Headers */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {dayNames.map(day => (
              <div key={day} className="p-2 text-center text-sm font-medium text-gray-500">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((date, index) => {
              if (!date) {
                return <div key={index} className="p-2 h-24"></div>;
              }

              const dayPosts = getPostsForDate(date);
              const isToday = date.toDateString() === today.toDateString();
              const isSelected = selectedDate && date.toDateString() === selectedDate.toDateString();

              return (
                <button
                  key={index}
                  onClick={() => setSelectedDate(date)}
                  className={`p-2 h-24 border border-gray-100 hover:bg-gray-50 transition-colors text-left relative ${
                    isToday ? 'bg-blue-50 border-blue-200' : ''
                  } ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
                >
                  <div className={`text-sm font-medium ${
                    isToday ? 'text-blue-600' : 'text-gray-900'
                  }`}>
                    {date.getDate()}
                  </div>
                  
                  {dayPosts.length > 0 && (
                    <div className="mt-1 space-y-1">
                      {dayPosts.slice(0, 2).map(post => (
                        <div
                          key={post.id}
                          className={`w-full h-1.5 rounded-full ${getStatusColor(post.status)}`}
                        />
                      ))}
                      {dayPosts.length > 2 && (
                        <div className="text-xs text-gray-500">
                          +{dayPosts.length - 2} more
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Details */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center space-x-2 mb-4">
            <CalendarIcon className="w-5 h-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              {selectedDate ? selectedDate.toLocaleDateString() : 'Select a date'}
            </h3>
          </div>

          {selectedDate ? (
            selectedDatePosts.length > 0 ? (
              <div className="space-y-4">
                {selectedDatePosts.map(post => (
                  <div key={post.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <div className={`w-3 h-3 rounded-full ${getStatusColor(post.status)}`} />
                        <span className="text-sm font-medium capitalize text-gray-700">
                          {post.status}
                        </span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleEditPost(post)}
                          className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                          title="Edit post"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {(post.status === 'scheduled' || post.status === 'draft' || post.status === 'failed') && facebookUser && selectedFacebookPage && (
                          <button
                            onClick={() => handlePublishPost(post)}
                            disabled={publishingPosts.has(post.id)}
                            className="p-1 text-gray-400 hover:text-green-600 transition-colors disabled:opacity-50"
                            title="Publish now"
                          >
                            {publishingPosts.has(post.id) ? (
                              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-green-600"></div>
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                          </button>
                        )}
                        <button
                          onClick={() => handleDeletePost(post.id)}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          title="Delete post"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    <p className="text-sm text-gray-900 mb-2 line-clamp-3">
                      {post.content}
                    </p>
                    
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {new Date(convertFromUTC(post.scheduledTime, userTimezone) + ':00').toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })} ({userTimezone})
                        </span>
                      </div>
                      
                      {post.comments.length > 0 && (
                        <div className="flex items-center space-x-1">
                          <MessageSquare className="w-3 h-3" />
                          <span>{post.comments.length} comment{post.comments.length !== 1 ? 's' : ''}</span>
                        </div>
                      )}
                    </div>
                    
                    {post.pageName && (
                      <div className="mt-2 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                        Page: {post.pageName}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <CalendarIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-2">No posts scheduled for this date</p>
                <button
                  onClick={onOpenComposer}
                  className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                >
                  Schedule a post
                </button>
              </div>
            )
          ) : (
            <div className="text-center py-8">
              <CalendarIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Click on a date to view scheduled posts</p>
            </div>
          )}
        </div>
      </div>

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