import { Post, Collection, QueueItem, TimeSlot } from '../types';
import { FacebookAuthService } from './FacebookAuthService';
import { getFacebookThemeId } from './backgroundStyles';
import { supabase } from '../lib/supabase';
import { getUserPosts, updatePostInSupabase } from './supabaseHelpers';

export class PostScheduler {
  private static instance: PostScheduler;
  private publishTimer: NodeJS.Timeout | null = null;
  private facebookAuth: FacebookAuthService;

  private constructor() {
    this.facebookAuth = FacebookAuthService.getInstance(import.meta.env.VITE_FACEBOOK_APP_ID || '725793530350059');
    this.startAutoPublisher();
  }

  public static getInstance(): PostScheduler {
    if (!PostScheduler.instance) {
      PostScheduler.instance = new PostScheduler();
    }
    return PostScheduler.instance;
  }

  public startAutoPublisher() {
    // Check every minute for posts to publish
    this.publishTimer = setInterval(() => {
      this.checkAndPublishPosts();
    }, 60000); // 60 seconds
  }

  public stopAutoPublisher() {
    if (this.publishTimer) {
      clearInterval(this.publishTimer);
      this.publishTimer = null;
    }
  }

  private async checkAndPublishPosts() {
    try {
      const posts = await this.getStoredPosts();
      // Allow 1 minute grace period for publishing
      const now = new Date(Date.now() + 60000);
      
      const postsToPublish = posts.filter(post => 
        post.status === 'scheduled' && 
        new Date(post.scheduledTime) <= now &&
        new Date(post.scheduledTime) > new Date(Date.now() - 300000) // Not more than 5 minutes old
      );

      for (const post of postsToPublish) {
        await this.publishPost(post);
      }
    } catch (error) {
      console.error('Error in auto-publisher:', error);
    }
  }

  private async publishPost(post: Post) {
    try {
      console.log(`Attempting to auto-publish post: ${post.id}`);
      
      // Check if we have the necessary Facebook credentials
      if (!post.pageId || !post.pageAccessToken) {
        throw new Error('Missing Facebook page credentials for scheduled post');
      }

      // Standard post publishing (including native backgrounds)
      let mediaIds: string[] = [];

      // Upload media files if any
      if (post.mediaFiles && post.mediaFiles.length > 0) {
        console.log(`Uploading ${post.mediaFiles.length} media files...`);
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
              
              try {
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
              } catch (supabaseError) {
                console.error('Failed to download from Supabase, checking if original file is available:', supabaseError);
                
                // Fallback: check if original file is still available
                if (mediaFile.file && mediaFile.file instanceof File) {
                  fileToUpload = mediaFile.file;
                  console.log(`Using fallback original file: ${mediaFile.fileName}`);
                } else {
                  throw new Error(`No file data available for ${mediaFile.fileName}. File may have been lost and Supabase storage is not accessible.`);
                }
              }
            } else {
              console.error('No file data available for media file:', mediaFile);
              throw new Error(`No file data available for ${mediaFile.fileName}. File may have been lost.`);
            }
            
            const mediaId = await this.facebookAuth.uploadMedia(
              fileToUpload,
              post.pageAccessToken,
              post.pageId
            );
            mediaIds.push(mediaId);
            console.log(`Uploaded media file: ${mediaFile.fileName} -> ${mediaId}`);
          } catch (error) {
            console.error('Error uploading media:', error);
            throw new Error(`Failed to upload ${mediaFile.fileName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
      }

      // Get background theme ID if available
      const themeId = post.backgroundStyle?.facebookThemeId;
      console.log('Publishing post with theme:', themeId);

      // Publish the post to Facebook
      const publishResult = await this.facebookAuth.publishPost(
        post.content,
        post.pageAccessToken,
        post.pageId,
        mediaIds.length > 0 ? mediaIds : undefined,
        themeId
      );

      console.log('Facebook publish result:', publishResult);

      // Update post status to published
      await updatePostInSupabase(post.id, {
        status: 'published',
        updatedAt: new Date().toISOString()
      });
      
      // Dispatch custom event to update UI
      window.dispatchEvent(new CustomEvent('postPublished', { detail: { postId: post.id, publishResult } }));
      
      // Schedule follow-up comments if any
      if (post.comments && post.comments.length > 0) {
        console.log(`Scheduling ${post.comments.length} follow-up comments for post ${post.id}`);
        this.scheduleComments(post, publishResult.id, post.pageAccessToken);
      }
      
      console.log(`Auto-published post: ${post.id}`);
    } catch (error) {
      console.error(`Failed to auto-publish post ${post.id}:`, error);
      
      // Mark as failed
      await updatePostInSupabase(post.id, {
        status: 'failed',
        updatedAt: new Date().toISOString()
      });
      
      // Dispatch custom event to update UI with error
      window.dispatchEvent(new CustomEvent('postPublishFailed', { 
        detail: { 
          postId: post.id, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        } 
      }));
    }
  }

  private scheduleComments(post: Post, facebookPostId: string, pageAccessToken: string) {
    if (!post.comments || post.comments.length === 0) return;
    
    console.log(`Scheduling ${post.comments.length} comments for Facebook post ${facebookPostId}`);
    
    post.comments.forEach(comment => {
      // Use the delay property directly (in minutes) and convert to milliseconds
      // This ensures comments are scheduled relative to when the main post was actually published
      const delayInMilliseconds = comment.delay * 60 * 1000; // Convert minutes to milliseconds
      const delay = Math.max(1000, delayInMilliseconds); // Minimum 1 second delay
      
      console.log(`Scheduling comment "${comment.text.substring(0, 50)}..." for ${comment.delay} minutes after main post publication (${Math.round(delay/1000/60)} minutes from now)`);
      
      setTimeout(async () => {
        try {
          // Upload comment media if any
          let mediaIds: string[] = [];
          if (comment.mediaFiles && comment.mediaFiles.length > 0) {
            console.log(`Uploading ${comment.mediaFiles.length} media files for comment...`);
            for (const mediaFile of comment.mediaFiles) {
              try {
                let fileToUpload: File;
                
                if (mediaFile.file && mediaFile.file instanceof File) {
                  // File is still in memory (same session)
                  fileToUpload = mediaFile.file;
                  console.log(`Using in-memory file for comment: ${mediaFile.fileName}`);
                } else if (mediaFile.supabasePath) {
                  // Download from Supabase Storage
                  console.log(`Downloading comment media ${mediaFile.fileName} from Supabase Storage...`);
                  
                  const { data: fileData, error: downloadError } = await supabase.storage
                    .from('media-files')
                    .download(mediaFile.supabasePath);
                  
                  if (downloadError) {
                    console.error('Supabase download error for comment media:', downloadError);
                    throw new Error(`Failed to download comment media ${mediaFile.fileName}: ${downloadError.message}`);
                  }
                  
                  // Reconstruct File object
                  const mimeType = mediaFile.mimeType || (mediaFile.type === 'video' ? 'video/mp4' : 'image/jpeg');
                  fileToUpload = new File([fileData], mediaFile.fileName, { type: mimeType });
                  console.log(`Successfully reconstructed File object for comment media ${mediaFile.fileName}`);
                } else {
                  console.error('No file data available for comment media file:', mediaFile);
                  throw new Error(`No file data available for comment media ${mediaFile.fileName}`);
                }
                
                const mediaId = await this.facebookAuth.uploadMedia(
                  fileToUpload,
                  pageAccessToken,
                  post.pageId!
                );
                mediaIds.push(mediaId);
                console.log(`Uploaded comment media: ${mediaFile.fileName} -> ${mediaId}`);
              } catch (error) {
                console.error('Error uploading comment media:', error);
                // Continue with comment even if media upload fails
              }
            }
          }

          const result = await this.publishComment(facebookPostId, comment.text, pageAccessToken, mediaIds);
          console.log(`Successfully published comment: ${comment.id}`);
          
          // Dispatch event for UI update
          window.dispatchEvent(new CustomEvent('commentPublished', { 
            detail: { 
              postId: post.id, 
              commentId: comment.id,
              facebookPostId,
              result
            } 
          }));
        } catch (error) {
          console.error(`Failed to publish comment ${comment.id}:`, error);
          
          // Dispatch event for UI update
          window.dispatchEvent(new CustomEvent('commentPublishFailed', { 
            detail: { 
              postId: post.id, 
              commentId: comment.id,
              error: error instanceof Error ? error.message : 'Unknown error'
            } 
          }));
        }
      }, delay);
    });
  }

  private async publishComment(postId: string, commentText: string, pageAccessToken: string, mediaIds?: string[]): Promise<any> {
    console.log(`Publishing comment to Facebook post ${postId}: "${commentText.substring(0, 50)}..."`, {
      postId,
      commentLength: commentText.length,
      hasAccessToken: !!pageAccessToken,
      mediaCount: mediaIds?.length || 0,
      accessTokenPreview: pageAccessToken ? `${pageAccessToken.substring(0, 10)}...` : 'MISSING'
    });
    return this.facebookAuth.publishComment(postId, commentText, pageAccessToken, mediaIds);
  }
  
  private async getStoredPosts(): Promise<Post[]> {
    try {
      return await getUserPosts();
    } catch (error) {
      console.error('Error fetching posts from Supabase:', error);
      return [];
    }
  }

  public generateCollectionQueue(collection: Collection): QueueItem[] {
    const queue: QueueItem[] = [];
    const { scheduleSettings } = collection;
    const startDate = new Date(scheduleSettings.startDate);
    const endDate = scheduleSettings.endDate ? new Date(scheduleSettings.endDate) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year from now
    
    const activeTimeSlots = scheduleSettings.timeSlots.filter(slot => slot.isActive);
    
    if (activeTimeSlots.length === 0) return queue;

    let currentDate = new Date(startDate);
    let postIndex = 0;
    
    while (currentDate <= endDate && postIndex < collection.posts.length) {
      const dayOfWeek = currentDate.getDay();
      const slotsForDay = activeTimeSlots.filter(slot => slot.dayOfWeek === dayOfWeek);
      
      for (const slot of slotsForDay) {
        if (postIndex >= collection.posts.length) break;
        
        const scheduledTime = new Date(currentDate);
        scheduledTime.setHours(slot.hour, slot.minute, 0, 0);
        
        // Skip past times
        if (scheduledTime > new Date()) {
          const queueItem: QueueItem = {
            id: `${collection.id}-${postIndex}-${scheduledTime.getTime()}`,
            collectionId: collection.id,
            postId: collection.posts[postIndex].id,
            scheduledTime: scheduledTime.toISOString(),
            status: 'queued',
            createdAt: new Date().toISOString()
          };
          
          queue.push(queueItem);
          postIndex++;
        }
      }
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return queue;
  }

  public getNextAvailableSlot(collection: Collection, existingPosts: Post[] = []): Date | null {
    const { scheduleSettings } = collection;
    const activeTimeSlots = scheduleSettings.timeSlots.filter(slot => slot.isActive);
    
    if (activeTimeSlots.length === 0) return null;

    // Add 1 minute buffer to ensure we don't schedule in the immediate past
    const now = new Date(Date.now() + 60000);
    let checkDate = new Date(Math.max(now.getTime(), new Date(scheduleSettings.startDate).getTime()));
    
    // Get all occupied time slots from existing posts
    const occupiedSlots = new Set(
      existingPosts.map(post => {
        const postDate = new Date(post.scheduledTime);
        return `${postDate.getFullYear()}-${postDate.getMonth()}-${postDate.getDate()}-${postDate.getHours()}-${postDate.getMinutes()}`;
      })
    );
    
    // Look for next available slot within next 30 days
    for (let i = 0; i < 365; i++) { // Extended to 1 year to find available slots
      const dayOfWeek = checkDate.getDay();
      const slotsForDay = activeTimeSlots
        .filter(slot => slot.dayOfWeek === dayOfWeek)
        .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
      
      for (const slot of slotsForDay) {
        const slotTime = new Date(checkDate);
        slotTime.setHours(slot.hour, slot.minute, 0, 0);
        
        // Create slot identifier
        const slotId = `${slotTime.getFullYear()}-${slotTime.getMonth()}-${slotTime.getDate()}-${slotTime.getHours()}-${slotTime.getMinutes()}`;
        
        // Check if slot is in the future and not occupied
        if (slotTime > now && !occupiedSlots.has(slotId)) {
          return slotTime;
        }
      }
      
      checkDate.setDate(checkDate.getDate() + 1);
    }
    
    return null;
  }
}

export const validateScheduleTime = (scheduledTime: string): boolean => {
  // scheduledTime is already in UTC format
  const scheduleDate = new Date(scheduledTime);
  const now = new Date();
  // Add 1 minute buffer to prevent scheduling in immediate past
  const minTime = new Date(now.getTime() + 60000);
  
  return scheduleDate > minTime;
};

export const reschedulePost = (post: Post, newTime: string): Post => {
  if (!validateScheduleTime(newTime)) {
    throw new Error('Cannot schedule post in the past');
  }
  
  return {
    ...post,
    scheduledTime: newTime,
    status: 'scheduled',
    updatedAt: new Date().toISOString()
  };
};