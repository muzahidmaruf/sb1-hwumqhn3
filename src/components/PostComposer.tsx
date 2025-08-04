import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, MessageSquare, Plus, Trash2, Image, Palette, Send, AlertCircle, Sparkles, Facebook, Globe, Settings, Users, ChevronDown, Repeat } from 'lucide-react';
import { Post, Comment, MediaFile, FacebookUser, FacebookPage } from '../types';
import CommentManager from './CommentManager';
import MediaUploader from './MediaUploader';
import { FacebookAuthService } from '../utils/FacebookAuthService';
import { timezones, getLocalTimezone, convertToUTC, convertFromUTC } from '../utils/timezones';
import { getFacebookThemeId, facebookBackgroundStyles } from '../utils/backgroundStyles';
import { supabase } from '../lib/supabase';

interface PostComposerProps {
  onSave: (post: Post) => void;
  onClose: () => void;
  post?: Post;
  facebookUser?: FacebookUser | null;
  selectedFacebookPage?: FacebookPage | null;
  defaultScheduledTime?: string | null;
  collectionContext?: {
    id: string;
    name: string;
    nextAvailableSlot: string | null;
  };
}

export default function PostComposer({ 
  onSave, 
  onClose, 
  post, 
  facebookUser, 
  selectedFacebookPage,
  defaultScheduledTime,
  collectionContext
}: PostComposerProps) {
  const [content, setContent] = useState(post?.content || '');
  const [scheduledTime, setScheduledTime] = useState(() => {
    if (post?.scheduledTime) return post.scheduledTime.slice(0, 16);
    if (defaultScheduledTime) return defaultScheduledTime.slice(0, 16);
    const now = new Date();
    now.setHours(now.getHours() + 1);
    return now.toISOString().slice(0, 16);
  });
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>(post?.mediaFiles || []);
  const [comments, setComments] = useState<Comment[]>(post?.comments || []);
  const [activeTab, setActiveTab] = useState<'post' | 'media' | 'background' | 'comments' | 'advanced'>('post');
  const [postType, setPostType] = useState<'scheduled' | 'instant'>('scheduled');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [selectedTimezone, setSelectedTimezone] = useState(() => {
    const saved = localStorage.getItem('selectedTimezone');
    return saved || getLocalTimezone();
  });
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedBackgroundColor, setSelectedBackgroundColor] = useState(() => {
    if (post?.backgroundStyle) {
      // Find matching background style from post
      const matchingStyle = facebookBackgroundStyles.find(style => 
        style.facebookThemeId === post.backgroundStyle?.facebookThemeId ||
        style.id === post.backgroundStyle?.id
      );
      return matchingStyle?.id || 'white';
    }
    return 'white';
  });
  const [uploadingFiles, setUploadingFiles] = useState<Set<string>>(new Set());
  const [uploadProgress, setUploadProgress] = useState<Map<string, number>>(new Map());
  const [selectedSocialAccount, setSelectedSocialAccount] = useState<string>(() => {
    // Default to the currently selected Facebook page if available
    return selectedFacebookPage?.id || '';
  });
  const [runStartTimeInput, setRunStartTimeInput] = useState('09:00'); // User input for initial time
  const [calculatedNextRunTime, setCalculatedNextRunTime] = useState<Date | null>(null);
  const [selectedSocialPlatform, setSelectedSocialPlatform] = useState('facebook');
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [autoCommentText, setAutoCommentText] = useState('');
  const [showAutoCommentSetup, setShowAutoCommentSetup] = useState(false);

  // 30 Min Run feature states
  const [is30MinRunEnabled, setIs30MinRunEnabled] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState(10);

  // Derive currentMode from is30MinRunEnabled state
  const currentMode = is30MinRunEnabled ? '30minrun' : 'normal';

  const facebookAuth = FacebookAuthService.getInstance(import.meta.env.VITE_FACEBOOK_APP_ID || '725793530350059');

  // Update current time every second for real-time validation in user's timezone
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Get current time in user's selected timezone
  const getCurrentTimeInTimezone = React.useMemo(() => {
    const now = new Date();
    const utcTime = now.toISOString();
    const localTime = convertFromUTC(utcTime, selectedTimezone);
    return new Date(localTime + ':00');
  }, [currentTime, selectedTimezone]);

  // Format current time for display
  const getCurrentTimeDisplay = React.useMemo(() => {
    return getCurrentTimeInTimezone.toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }, [getCurrentTimeInTimezone]);

  // Effect to update scheduledTime when calculatedNextRunTime changes in 30minrun mode
  useEffect(() => {
    if (is30MinRunEnabled && calculatedNextRunTime) {
      setScheduledTime(calculatedNextRunTime.toISOString().slice(0, 16));
    }
  }, [is30MinRunEnabled, calculatedNextRunTime]);

  const calculateInitialRunTime = () => {
    const [hours, minutes] = runStartTimeInput.split(':').map(Number);
    const now = new Date();
    let initialScheduled = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);

    // Add the selected delay for the first post
    initialScheduled.setMinutes(initialScheduled.getMinutes() + delayMinutes);

    // If the calculated time is in the past, move it to tomorrow
    if (initialScheduled < now) {
      initialScheduled.setDate(initialScheduled.getDate() + 1);
    }
    setCalculatedNextRunTime(initialScheduled);
  };

  // Real-time validation of scheduled time with timezone consideration
  const isScheduledTimeValid = React.useMemo(() => {
    if (!scheduledTime) return false;
    const utcScheduledTime = convertToUTC(scheduledTime, selectedTimezone);
    const utcCurrentTime = currentTime.toISOString();
    // Allow scheduling if the UTC time is at least 1 minute in the future
    return new Date(utcScheduledTime) > new Date(new Date(utcCurrentTime).getTime() + 60000);
  }, [scheduledTime, selectedTimezone, currentTime]);

  // Get minimum datetime for input (in user's timezone)
  const getMinDateTime = React.useMemo(() => {
    const now = getCurrentTimeInTimezone;
    // Add 1 minute buffer
    const minTime = new Date(now.getTime() + 60000);
    return minTime.toISOString().slice(0, 16);
  }, [selectedTimezone, currentTime]);

  // Get available social accounts
  const availableSocialAccounts = React.useMemo(() => {
    const accounts = [];

    // Add Facebook page if available
    if (selectedFacebookPage) {
      accounts.push({
        id: selectedFacebookPage.id,
        name: selectedFacebookPage.name,
        platform: 'facebook',
        icon: Facebook,
        avatar: selectedFacebookPage.picture?.data?.url,
        category: selectedFacebookPage.category
      });
    }

    // Future: Add other social platforms here (Instagram, Twitter, LinkedIn, etc.)
    
    return accounts;
  }, [selectedFacebookPage]);

  // Get selected account details
  const selectedAccount = availableSocialAccounts.find(account => account.id === selectedSocialAccount);

  const handleSave = async () => {
    if (!content.trim()) return;

    // Validate schedule time is not in the past
    setPublishError(null);
    setIsPublishing(true);

    let finalScheduledTime: string;
    let finalStatus: Post['status'];

    if (is30MinRunEnabled) {
      if (!calculatedNextRunTime) {
        setPublishError('Please set a start time for the 30 min run.');
        setIsPublishing(false);
        return;
      }
      finalScheduledTime = calculatedNextRunTime.toISOString();
      finalStatus = 'scheduled'; // Always scheduled in 30 min run mode
    } else { // Normal mode logic
      if (postType === 'scheduled') {
        if (!isScheduledTimeValid) {
          setPublishError('Cannot schedule post in the past. Please select a future time.');
          setIsPublishing(false);
          return;
        }
        finalScheduledTime = convertToUTC(scheduledTime, selectedTimezone);
        finalStatus = 'scheduled';
      } else { // Instant post
        if (!selectedAccount) {
          setPublishError('Please select a social media account to post to.');
          setIsPublishing(false);
          return;
        }

        finalScheduledTime = new Date().toISOString();
        finalStatus = 'published';
      }
    }

    try {
      let mediaIds: string[] = [];

      // Upload media files if any and we have Facebook credentials
      if (mediaFiles.length > 0 && selectedFacebookPage) {
        console.log(`Starting upload of ${mediaFiles.length} media files...`);
        setPublishError('Uploading media files...');
        
        for (const mediaFile of mediaFiles) {
          try {
            setUploadingFiles(prev => new Set(prev).add(mediaFile.id));
            console.log(`Uploading file: ${mediaFile.fileName} (${mediaFile.mimeType})`);
            
            // Validate file before upload
            if (!mediaFile.mimeType?.startsWith('image/') && !mediaFile.mimeType?.startsWith('video/')) {
              throw new Error(`Invalid file type: ${mediaFile.fileName}. Only images and videos are supported.`);
            }
            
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
            setUploadingFiles(prev => {
              const newSet = new Set(prev);
              newSet.delete(mediaFile.id);
              return newSet;
            });
          } catch (error) {
            console.error('Error uploading media:', error);
            setUploadingFiles(prev => {
              const newSet = new Set(prev);
              newSet.delete(mediaFile.id);
              return newSet;
            });
            throw new Error(`Failed to upload ${mediaFile.fileName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
        console.log('All media files uploaded successfully:', mediaIds);
        setPublishError(null);
      }

      // Get the selected background style
      const selectedBgStyle = facebookBackgroundStyles.find(bg => bg.id === selectedBackgroundColor);
      
      // Publish the post immediately if it's an instant post
      if (currentMode === 'normal' && postType === 'instant' && selectedFacebookPage) {
        console.log('Publishing instant post with media IDs:', mediaIds);
        console.log('Publishing instant post with content:', content.trim().substring(0, 100) + '...');
        await facebookAuth.publishPost(
          content.trim(),
          selectedFacebookPage.access_token,
          selectedFacebookPage.id,
          mediaIds.length > 0 ? mediaIds : undefined,
          selectedBgStyle?.facebookThemeId
        );
        console.log('Instant post published successfully');
      }

      const postData: Post = {
        id: post?.id || '',
        content: content.trim(),
        scheduledTime: finalScheduledTime,
        status: finalStatus,
        mediaFiles,
        backgroundStyle: selectedBackgroundColor !== 'white' && selectedBgStyle ? {
          id: selectedBgStyle.id,
          name: selectedBgStyle.name,
          background: selectedBgStyle.background,
          textColor: selectedBgStyle.textColor,
          facebookThemeId: selectedBgStyle.facebookThemeId,
          isNativeSupported: true
        } : undefined,
        comments,
        createdAt: post?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pageId: selectedAccount?.id,
        pageName: selectedAccount?.name,
        pageAccessToken: selectedFacebookPage?.access_token,
        postType: selectedBackgroundColor !== 'white' && selectedBgStyle ? 'canvas' : 'standard'
      };

      onSave(postData);
      
      // Handle post-save actions
      if (is30MinRunEnabled) {
        // Calculate next time slot
        const nextSlot = new Date(calculatedNextRunTime!.getTime() + delayMinutes * 60 * 1000);
        setCalculatedNextRunTime(nextSlot);
        // Reset composer for next post
        setContent('');
        setMediaFiles([]);
        setComments([]);
        setSelectedBackgroundColor('white');
        setPublishError(null);
        setUploadingFiles(new Set());
        setUploadProgress(new Map());
        setShowAutoCommentSetup(false);
        setAutoCommentText('');
      } else {
        onClose(); // Close composer in normal mode
      }
    } catch (error) {
      console.error('Error publishing post:', error);
      
      // Provide detailed error information
      let errorMessage = 'Failed to save/publish post';
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      
      // Add helpful context based on the error
      if (errorMessage.includes('Access token')) {
        errorMessage += '\n\nPlease reconnect your Facebook account in the Facebook Account tab.';
      } else if (errorMessage.includes('permissions')) {
        errorMessage += '\n\nPlease ensure you have proper permissions for the selected Facebook page.';
      } else if (errorMessage.includes('upload')) {
        errorMessage += '\n\nThere was an issue uploading your media files. Please try again or use different files.';
      }
      
      setPublishError(errorMessage);
    } finally {
      setIsPublishing(false);
    }
  };

  const addComment = () => {
    // Calculate delay based on comment position
    const commentIndex = comments.length;
    let delayInSeconds: number;
    
    if (commentIndex === 0) {
      // First comment: minimum 30 seconds after post
      delayInSeconds = 30;
    } else {
      // Subsequent comments: 30 seconds + (30 seconds * comment index)
      delayInSeconds = 30 + (commentIndex * 30);
    }
    
    const delayInMinutes = delayInSeconds / 60;
    
    // Calculate comment scheduled time based on post scheduled time + delay
    const postTime = postType === 'scheduled' 
      ? convertToUTC(scheduledTime, selectedTimezone)
      : new Date().toISOString();
    const commentTime = new Date(new Date(postTime).getTime() + delayInSeconds * 1000).toISOString();
    
    const newComment: Comment = {
      id: Date.now().toString(),
      text: '',
      scheduledTime: commentTime,
      delay: delayInMinutes,
      mediaFiles: []
    };
    setComments([...comments, newComment]);
  };

  const updateComment = (commentId: string, updatedComment: Partial<Comment>) => {
    // If delay is being updated, recalculate scheduled time
    if (updatedComment.delay !== undefined) {
      // Ensure minimum 30 seconds delay
      const minDelayInSeconds = 30;
      const delayInSeconds = Math.max(updatedComment.delay * 60, minDelayInSeconds);
      const actualDelayInMinutes = delayInSeconds / 60;
      
      const postTime = postType === 'scheduled' 
        ? convertToUTC(scheduledTime, selectedTimezone)
        : new Date().toISOString();
      const commentTime = new Date(new Date(postTime).getTime() + delayInSeconds * 1000).toISOString();
      updatedComment.scheduledTime = commentTime;
      updatedComment.delay = actualDelayInMinutes;
    }
    
    setComments(comments.map(comment =>
      comment.id === commentId ? { ...comment, ...updatedComment } : comment
    ));
  };

  const removeComment = (commentId: string) => {
    setComments(comments.filter(comment => comment.id !== commentId));
  };

  const handleTimezoneChange = (timezone: string) => {
    setSelectedTimezone(timezone);
    localStorage.setItem('selectedTimezone', timezone);
  };

  // Get the currently selected background style for UI display
  const selectedBgStyle = facebookBackgroundStyles.find(bg => bg.id === selectedBackgroundColor) || facebookBackgroundStyles[0];

  const handleMediaAdd = (newFiles: MediaFile[]) => {
    setMediaFiles([...mediaFiles, ...newFiles]);
  };

  const handleMediaRemove = (fileId: string) => {
    const fileToRemove = mediaFiles.find(f => f.id === fileId);
    if (fileToRemove) {
      // Only revoke blob URLs, not Supabase URLs
      if (fileToRemove.url.startsWith('blob:')) {
        URL.revokeObjectURL(fileToRemove.url);
      }
    }
    setMediaFiles(mediaFiles.filter(f => f.id !== fileId));
    setUploadingFiles(prev => {
      const newSet = new Set(prev);
      newSet.delete(fileId);
      return newSet;
    });
    setUploadProgress(prev => {
      const newMap = new Map(prev);
      newMap.delete(fileId);
      return newMap;
    });
  };

  const handleUploadProgress = (fileId: string, progress: number) => {
    setUploadProgress(prev => new Map(prev).set(fileId, progress));
  };

  const parseAutoComments = () => {
    if (!autoCommentText.trim()) return;

    // Split by numbered points and process each section
    const sections = autoCommentText.split(/(?=^\d+\.\s)/m).filter(section => section.trim());
    
    let parsedComments: string[] = [];
    
    if (sections.length > 0) {
      // Process each numbered section
      parsedComments = sections
        .filter(section => /^\d+\.\s/.test(section.trim())) // Only sections that start with numbers
        .map(section => {
          let content = section.trim();
          
          // Clean up the content while preserving sub-bullets
          content = content
            .replace(/^\s*-\s+/gm, '• ') // Convert - to bullet points
            .replace(/\n\s*\n+/g, '\n') // Remove excessive line breaks but keep structure
            .trim();
          
          return content;
        });
    } else {
      // Fallback: split by double line breaks for paragraph-style content
      parsedComments = autoCommentText
        .split(/\n\s*\n/)
        .map(comment => comment.trim())
        .filter(comment => comment.length > 0);
    }

    if (parsedComments.length === 0) {
      alert('No valid bullet points found. Please format your content with numbered points (1. 2. 3. etc.)');
      return;
    }


    // Clear existing comments
    setComments([]);

    // Create new comments with proper delays
    const newComments: Comment[] = parsedComments.map((commentText, index) => {
      // Calculate delay in minutes: first comment 1min, then +1min for each subsequent
      let delayInSeconds: number;
      if (index === 0) {
        delayInSeconds = 30; // First comment: 30 seconds
      } else {
        delayInSeconds = 30 + (index * 30); // Subsequent: 30s + 30s per comment
      }
      
      const delayInMinutes = delayInSeconds / 60;
      
      const postTime = postType === 'scheduled' 
        ? convertToUTC(scheduledTime, selectedTimezone)
        : new Date().toISOString();
      const commentTime = new Date(new Date(postTime).getTime() + delayInSeconds * 1000).toISOString();
      
      return {
        id: (Date.now() + index).toString(),
        text: commentText,
        scheduledTime: commentTime,
        delay: delayInMinutes,
        mediaFiles: []
      };
    });

    setComments(newComments);
    setAutoCommentText('');
    setShowAutoCommentSetup(false);
    
    alert(`Successfully created ${newComments.length} scheduled comments! Comments are scheduled in order 1, 2, 3...`);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800">
            {post ? 'Edit Post' : 'Create New Post'}
            {currentMode === '30minrun' && <span className="ml-2 text-purple-600">(30 Min Run)</span>}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Main Content */}
        <div className="p-6">
          {/* Collection Context Info */}
          {collectionContext && (
            <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span className="text-blue-800 font-medium">
                  Creating post for collection: {collectionContext.name}
                </span>
              </div>
              {collectionContext.nextAvailableSlot && (
                <p className="text-blue-700 text-xs mt-1">
                  This post will be automatically queued for the next available time slot.
                </p>
              )}
            </div>
          )}

          {/* User Info */}
          <div className="flex items-center mb-4">
            {selectedAccount?.avatar ? (
              <img
                src={selectedAccount.avatar}
                alt={selectedAccount.name}
                className="w-12 h-12 rounded-full mr-4"
              />
            ) : (
              <div className="w-12 h-12 rounded-full mr-4 bg-gray-400 flex items-center justify-center">
                {selectedAccount ? (
                  <selectedAccount.icon className="w-6 h-6 text-white" />
                ) : (
                  <span className="text-white font-medium text-sm">U</span>
                )}
              </div>
            )}
            <div>
              <h2 className="font-semibold text-gray-800">
                {selectedAccount?.name || 'Demo User'}
              </h2>
              <span className="bg-gray-200 text-gray-600 text-sm px-2 py-0.5 rounded-full flex items-center space-x-1">
                <Globe className="w-3 h-3" />
                <span>Public</span>
              </span>
            </div>
          </div>

          {/* Post Text Area with Background */}
          <div 
            className="rounded-lg p-6 mb-4 flex items-center justify-center transition-all duration-300 min-h-[280px] relative overflow-hidden"
            style={{ 
              background: selectedBgStyle.background,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              boxShadow: selectedBackgroundColor !== 'white' ? 'inset 0 0 100px rgba(0,0,0,0.1)' : 'none'
            }}
          >
            {/* Facebook-style overlay for better text readability */}
            {selectedBackgroundColor !== 'white' && (
              <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-black/10 pointer-events-none" />
            )}
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's on your mind?"
              className={`w-full h-full bg-transparent border-none outline-none resize-none text-center font-bold placeholder-opacity-60 relative z-10 ${
                selectedBackgroundColor !== 'white' ? 'text-4xl leading-tight' : 'text-xl leading-relaxed'
              }`}
              style={{ 
                color: selectedBgStyle.textColor,
                minHeight: '200px',
                textShadow: selectedBackgroundColor !== 'white' ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
                fontFamily: selectedBackgroundColor !== 'white' ? 'system-ui, -apple-system, sans-serif' : 'inherit'
              }}
            />
          </div>

          {/* Color Palette Selectors */}
          <div className="flex justify-center space-x-3 mb-6">
            {facebookBackgroundStyles.map((color) => (
              <button
                key={color.id}
                onClick={() => setSelectedBackgroundColor(color.id)}
                className={`w-10 h-10 rounded-full border-3 transition-all duration-200 shadow-md hover:shadow-lg ${
                  selectedBackgroundColor === color.id 
                    ? 'border-blue-500 scale-110 ring-2 ring-blue-200' 
                    : 'border-white hover:scale-105'
                }`}
                style={{ 
                  background: color.background,
                  ...(color.id === 'white' && { border: '3px solid #e5e7eb' })
                }}
                title={color.name}
              >
                {selectedBackgroundColor === color.id && (
                  <div className="w-full h-full rounded-full flex items-center justify-center">
                    <div className="w-3 h-3 bg-white rounded-full shadow-sm" />
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Follow-up Comments Section */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <MessageSquare className="w-4 h-4 text-gray-600" />
                <label className="text-sm font-medium text-gray-700">
                  Follow-up Comments
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowAutoCommentSetup(!showAutoCommentSetup)}
                  className="text-purple-600 hover:text-purple-700 text-sm flex items-center space-x-1 transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Auto Setup</span>
                </button>
                <button
                  onClick={addComment}
                  className="text-blue-600 hover:text-blue-700 text-sm flex items-center space-x-1 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Comment</span>
                </button>
              </div>
            </div>
            
            {/* Auto Comment Setup */}
            {showAutoCommentSetup && (
              <div className="mb-4 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-3">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <h4 className="text-sm font-medium text-purple-900">Auto Comment Setup</h4>
                </div>
                <p className="text-xs text-purple-700 mb-3">
                  Paste content with numbered bullet points (1. 2. 3. etc.). Each point will become a scheduled comment, arranged from last to first.
                </p>
                <textarea
                  value={autoCommentText}
                  onChange={(e) => setAutoCommentText(e.target.value)}
                  placeholder="1. First point: Your content here
- Sub-point details
- More details

2. Second point: Your content here
- Sub-point details

3. Third point: Your content here..."
                  className="w-full h-32 px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none text-sm"
                />
                <div className="flex items-center justify-between mt-3">
                  <span className="text-xs text-purple-600">
                    {autoCommentText.trim() ? (() => {
                      const sections = autoCommentText.split(/(?=^\d+\.\s)/m).filter(section => section.trim());
                      const numberedSections = sections.filter(section => /^\d+\.\s/.test(section.trim()));
                      return `${numberedSections.length} bullet points detected`;
                    })() : 
                      'Paste your numbered content above'
                    }
                  </span>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => {
                        setAutoCommentText('');
                        setShowAutoCommentSetup(false);
                      }}
                      className="px-3 py-1 text-xs text-purple-600 hover:text-purple-700 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={parseAutoComments}
                      disabled={!autoCommentText.trim()}
                      className="px-3 py-1 text-xs bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white rounded transition-colors"
                    >
                      Create Comments
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            <div className="max-h-60 overflow-y-auto">
              <CommentManager
                comments={comments}
                postScheduledTime={convertToUTC(scheduledTime, selectedTimezone)}
                onUpdateComment={updateComment}
                onRemoveComment={removeComment}
              />
            </div>
          </div>

          {/* Media Upload Section */}
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <Image className="w-4 h-4 text-gray-600" />
              <label className="text-sm font-medium text-gray-700">
                Media Files (Images & Videos)
              </label>
              {mediaFiles.length > 0 && (
                <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                  {mediaFiles.length} file{mediaFiles.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <MediaUploader
              mediaFiles={mediaFiles}
              onMediaAdd={handleMediaAdd}
              onMediaRemove={handleMediaRemove}
              onUploadProgress={handleUploadProgress}
              uploadingFiles={uploadingFiles}
              maxFiles={10}
            />
            {mediaFiles.length > 0 && (
              <div className="mt-2 text-xs text-gray-500">
                Media files will be uploaded to Supabase Storage when the post is saved
              </div>
            )}
          </div>

          {/* Advanced Options Toggle */}
          <div className="mb-4">
            <button
              onClick={() => setActiveTab(activeTab === 'post' ? 'advanced' : 'post')}
              className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center space-x-1"
            >
              <Settings className="w-4 h-4" />
              <span>{activeTab === 'post' ? 'Show Advanced Options' : 'Hide Advanced Options'}</span>
            </button>
          </div>

          {/* Advanced Options */}
          {activeTab === 'advanced' && (
            <div className="space-y-4 mb-6 p-4 bg-gray-50 rounded-lg">
              {/* 30 Min Run Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      30 Min Run Mode
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      Schedule multiple posts with fixed time intervals
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={is30MinRunEnabled}
                      onChange={(e) => setIs30MinRunEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                  </label>
                </div>

                {is30MinRunEnabled && (
                  <div className="space-y-4 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-purple-800 mb-2">
                          Start Time
                        </label>
                        <input
                          type="time"
                          value={runStartTimeInput}
                          onChange={(e) => setRunStartTimeInput(e.target.value)}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-purple-800 mb-2">
                          Delay Between Posts
                        </label>
                        <select
                          value={delayMinutes}
                          onChange={(e) => setDelayMinutes(parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        >
                          <option value={10}>10 minutes</option>
                          <option value={30}>30 minutes</option>
                          <option value={60}>60 minutes</option>
                        </select>
                      </div>
                    </div>
                    
                    <button
                      onClick={calculateInitialRunTime}
                      className="w-full bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-colors"
                    >
                      Calculate Schedule
                    </button>
                    
                    {calculatedNextRunTime && (
                      <div className="bg-purple-100 border border-purple-300 rounded-lg p-3">
                        <p className="text-sm font-medium text-purple-800">
                          Next post will be scheduled for:
                        </p>
                        <p className="text-lg font-bold text-purple-900">
                          {calculatedNextRunTime.toLocaleString('en-US', {
                            weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
                            hour: '2-digit', minute: '2-digit', hour12: true
                          })} ({selectedTimezone})
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Social Account Selection */}
              {availableSocialAccounts.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Post to Social Account
                  </label>
                  <div className="relative">
                    <button
                      onClick={() => setShowAccountDropdown(!showAccountDropdown)}
                      className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-left flex items-center justify-between hover:border-gray-400 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        {selectedAccount ? (
                          <>
                            {selectedAccount.avatar ? (
                              <img
                                src={selectedAccount.avatar}
                                alt={selectedAccount.name}
                                className="w-6 h-6 rounded-full"
                              />
                            ) : (
                              <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                                <selectedAccount.icon className="w-4 h-4 text-white" />
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-gray-900">{selectedAccount.name}</p>
                              <p className="text-sm text-gray-500 capitalize">{selectedAccount.platform}</p>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center space-x-3">
                            <div className="w-6 h-6 bg-gray-300 rounded-full"></div>
                            <span className="text-gray-500">Select an account...</span>
                          </div>
                        )}
                      </div>
                      <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${
                        showAccountDropdown ? 'rotate-180' : ''
                      }`} />
                    </button>

                    {showAccountDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {availableSocialAccounts.map((account) => (
                          <button
                            key={account.id}
                            onClick={() => {
                              setSelectedSocialAccount(account.id);
                              setShowAccountDropdown(false);
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center space-x-3 transition-colors"
                          >
                            {account.avatar ? (
                              <img
                                src={account.avatar}
                                alt={account.name}
                                className="w-8 h-8 rounded-full"
                              />
                            ) : (
                              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                                <account.icon className="w-4 h-4 text-white" />
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-gray-900">{account.name}</p>
                              <p className="text-sm text-gray-500">
                                {account.platform.charAt(0).toUpperCase() + account.platform.slice(1)}
                                {account.category && ` • ${account.category}`}
                              </p>
                            </div>
                            {selectedSocialAccount === account.id && (
                              <div className="ml-auto w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
                                <div className="w-2 h-2 bg-white rounded-full"></div>
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {!selectedAccount && (
                    <p className="text-xs text-red-600 mt-1">
                      Please select a social media account to post to
                    </p>
                  )}
                </div>
              )}

              {/* Post Type Selection - Only show if NOT in collection context */}
              {!collectionContext && !is30MinRunEnabled && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Post Type
                  </label>
                  <div className="flex space-x-4">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="postType"
                        value="scheduled"
                        checked={postType === 'scheduled'}
                        onChange={(e) => setPostType(e.target.value as 'scheduled' | 'instant')}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-700">Schedule for later</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="postType"
                        value="instant"
                        checked={postType === 'instant'}
                        onChange={(e) => setPostType(e.target.value as 'scheduled' | 'instant')}
                        className="mr-2"
                        disabled={!selectedAccount}
                      />
                      <span className="text-sm text-gray-700">Post now</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Scheduled Time - Only show if NOT in collection context and post type is scheduled */}
              {!collectionContext && !is30MinRunEnabled && postType === 'scheduled' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Schedule Time
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                    disabled={is30MinRunEnabled}
                    min={getMinDateTime}
                  />
                  {scheduledTime && !isScheduledTimeValid && (
                    <p className="text-xs text-red-600 mt-1">
                      Cannot schedule posts in the past
                    </p>
                  )}
                  {postType === 'scheduled' && !selectedAccount && (
                    <p className="text-xs text-yellow-600 mt-1">
                      Select a social media account above to enable auto-publishing when the scheduled time arrives
                    </p>
                  )}
                </div>
              )}

              {/* Collection Auto-Queue Info */}
              {collectionContext && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="flex items-center space-x-2 mb-2">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span className="text-blue-800 font-medium text-sm">Auto-Queue Scheduling</span>
                  </div>
                  <p className="text-blue-700 text-xs">
                    This post will be automatically scheduled for the next available time slot in the collection queue.
                  </p>
                  {collectionContext.nextAvailableSlot && (
                    <p className="text-blue-600 text-xs mt-1 font-medium">
                      Next slot: {new Date(collectionContext.nextAvailableSlot).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-200 pt-4 px-6 pb-6">
          <div className="flex-1">
            {uploadingFiles.size > 0 && (
              <p className="text-sm text-blue-600 flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                <span>Uploading {uploadingFiles.size} media file{uploadingFiles.size !== 1 ? 's' : ''}...</span>
              </p>
            )}
            {postType === 'instant' && !selectedAccount && (
              <p className="text-sm text-yellow-600">
                {currentMode === 'normal' ? 'Select a social media account to publish instantly' : ''}
              </p>
            )}
            {publishError && (
              <div className="text-sm text-red-500 whitespace-pre-line">
                {publishError}
              </div>
            )}
            {currentMode === 'normal' && postType === 'scheduled' && !selectedAccount && (
              <p className="text-sm text-gray-500">
                Select a social media account above to enable auto-publishing when the scheduled time arrives
              </p>
            )}
          </div>
          <button
            onClick={handleSave}
            disabled={
              !content.trim() ||
              isPublishing ||
              (!is30MinRunEnabled && postType === 'instant' && !selectedAccount) ||
              (!is30MinRunEnabled && postType === 'scheduled' && !isScheduledTimeValid) ||
              (is30MinRunEnabled && !calculatedNextRunTime)
            }
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2 px-6 rounded-lg transition-colors flex items-center space-x-2"
          >
            {isPublishing && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
            <span>
              {isPublishing 
                ? 'Saving...' 
                : post 
                  ? 'Update Post' 
                  : is30MinRunEnabled
                    ? 'Schedule This Post & Next'
                    : postType === 'instant'
                      ? 'Post'
                      : 'Schedule Post'
              }
            </span>
          </button>
          {is30MinRunEnabled && (
            <button
              onClick={onClose}
              className="ml-4 px-6 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              Exit 30 Min Run
            </button>
          )}
        </div>
      </div>
    </div>
  );
}