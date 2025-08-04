import { supabase } from '../lib/supabase';
import { Post, MediaFile } from '../types';

export interface SupabasePost {
  id: string;
  user_id: string;
  content: string;
  scheduled_time: string;
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  media_files: any[];
  comments: any[];
  created_at: string;
  updated_at: string;
  page_id?: string;
  page_name?: string;
  page_access_token?: string;
  post_type: 'standard' | 'canvas';
  background_style?: any;
}

// Convert Supabase post to app Post format
export function convertSupabasePostToPost(supabasePost: SupabasePost): Post {
  console.log('=== CONVERTING SUPABASE POST TO APP POST ===');
  console.log('Raw supabasePost.media_files:', JSON.stringify(supabasePost.media_files, null, 2));
  
  // Convert media files and generate public URLs for Supabase-stored files
  const mediaFiles = (supabasePost.media_files || []).map((mediaFile: any) => {
    console.log('=== MEDIA FILE DEBUG START ===');
    console.log('Original mediaFile object:', JSON.stringify(mediaFile, null, 2));
    console.log('Supabase path being used:', mediaFile.supabasePath);
    
    let url = ''; // Start with empty URL - we'll generate it from supabasePath
    
    // If the media file is stored in Supabase Storage, generate its public URL
    if (mediaFile.supabasePath) {
      console.log('Calling getPublicUrl for path:', mediaFile.supabasePath);
      
      try {
        const { data, error } = supabase.storage
          .from('media-files')
          .getPublicUrl(mediaFile.supabasePath);
        
        console.log('Raw response from getPublicUrl:');
        console.log('- data object:', JSON.stringify(data, null, 2));
        console.log('- error object:', JSON.stringify(error, null, 2));
        
        if (error) {
          console.error('Error getting public URL for media file:', error);
          console.error('Failed path:', mediaFile.supabasePath);
        } else if (data && data.publicUrl) {
          url = data.publicUrl;
          console.log('Successfully generated public URL (full):', url);
          console.log('URL length:', url.length);
          console.log('URL starts with:', url.substring(0, 50));
          console.log('URL ends with:', url.substring(url.length - 50));
        } else {
          console.warn('No public URL returned for media file:', mediaFile.supabasePath);
          console.warn('Data object was:', JSON.stringify(data, null, 2));
        }
      } catch (err) {
        console.error('Exception while getting public URL:', err);
        console.error('Exception details:', JSON.stringify(error, null, 2));
      }
    } else {
      console.warn('No supabasePath found for media file:', mediaFile.id);
    }
    
    console.log('Final URL assigned to media file:', url);
    console.log('=== MEDIA FILE DEBUG END ===');
    
    return {
      id: mediaFile.id,
      fileName: mediaFile.fileName,
      fileSize: mediaFile.fileSize,
      mimeType: mediaFile.mimeType,
      type: mediaFile.type,
      supabasePath: mediaFile.supabasePath,
      url // Generated public URL from Supabase Storage
      // Note: file property is intentionally excluded as it's not needed for display
    };
  });

  // Convert comments and generate public URLs for their media files
  const comments = (supabasePost.comments || []).map((comment: any) => {
    const commentMediaFiles = (comment.mediaFiles || []).map((mediaFile: any) => {
      console.log('=== COMMENT MEDIA FILE DEBUG START ===');
      console.log('Original comment mediaFile object:', JSON.stringify(mediaFile, null, 2));
      console.log('Comment media Supabase path being used:', mediaFile.supabasePath);
      
      let url = ''; // Start with empty URL - we'll generate it from supabasePath
      
      // If the media file is stored in Supabase Storage, generate its public URL
      if (mediaFile.supabasePath) {
        console.log('Calling getPublicUrl for comment media path:', mediaFile.supabasePath);
        
        try {
          const { data, error } = supabase.storage
            .from('media-files')
            .getPublicUrl(mediaFile.supabasePath);
          
          console.log('Raw response from getPublicUrl for comment media:');
          console.log('- data object:', JSON.stringify(data, null, 2));
          console.log('- error object:', JSON.stringify(error, null, 2));
          
          if (error) {
            console.error('Error getting public URL for comment media file:', error);
            console.error('Failed comment media path:', mediaFile.supabasePath);
          } else if (data && data.publicUrl) {
            url = data.publicUrl;
            console.log('Successfully generated public URL for comment media (full):', url);
            console.log('Comment media URL length:', url.length);
            console.log('Comment media URL starts with:', url.substring(0, 50));
            console.log('Comment media URL ends with:', url.substring(url.length - 50));
          } else {
            console.warn('No public URL returned for comment media file:', mediaFile.supabasePath);
            console.warn('Comment media data object was:', JSON.stringify(data, null, 2));
          }
        } catch (err) {
          console.error('Exception while getting public URL for comment media:', err);
          console.error('Comment media exception details:', JSON.stringify(err, null, 2));
        }
      } else {
        console.warn('No supabasePath found for comment media file:', mediaFile.id);
      }
      
      console.log('Final URL assigned to comment media file:', url);
      console.log('=== COMMENT MEDIA FILE DEBUG END ===');
      
      return {
        id: mediaFile.id,
        fileName: mediaFile.fileName,
        fileSize: mediaFile.fileSize,
        mimeType: mediaFile.mimeType,
        type: mediaFile.type,
        supabasePath: mediaFile.supabasePath,
        url // Generated public URL from Supabase Storage
        // Note: file property is intentionally excluded as it's not needed for display
      };
    });
    
    return {
      ...comment,
      mediaFiles: commentMediaFiles
    };
  });

  console.log('=== CONVERSION COMPLETE ===');
  console.log('Final mediaFiles count:', mediaFiles.length);
  console.log('Final comments count:', comments.length);
  
  return {
    id: supabasePost.id,
    content: supabasePost.content,
    scheduledTime: supabasePost.scheduled_time,
    status: supabasePost.status,
    mediaFiles,
    comments,
    createdAt: supabasePost.created_at,
    updatedAt: supabasePost.updated_at,
    pageId: supabasePost.page_id,
    pageName: supabasePost.page_name,
    pageAccessToken: supabasePost.page_access_token,
    postType: supabasePost.post_type,
    backgroundStyle: supabasePost.background_style
  };
}

// Convert app Post to Supabase format
export function convertPostToSupabasePost(post: Post, userId: string): Omit<SupabasePost, 'id' | 'created_at' | 'updated_at'> {
  // Clean media files - remove temporary blob URLs and File objects, keep only supabasePath
  const cleanMediaFiles = (post.mediaFiles || []).map(mediaFile => {
    const cleanedFile = {
      id: mediaFile.id,
      fileName: mediaFile.fileName,
      fileSize: mediaFile.fileSize,
      mimeType: mediaFile.mimeType,
      type: mediaFile.type,
      supabasePath: mediaFile.supabasePath
      // Explicitly exclude: url (blob URLs), file (File objects)
    };
    
    console.log('Cleaning media file for database storage:', {
      originalUrl: mediaFile.url,
      hasFile: !!mediaFile.file,
      supabasePath: mediaFile.supabasePath,
      cleanedFile
    });
    
    return cleanedFile;
  });

  // Clean comment media files
  const cleanComments = (post.comments || []).map(comment => ({
    ...comment,
    mediaFiles: (comment.mediaFiles || []).map(mediaFile => {
      const cleanedFile = {
        id: mediaFile.id,
        fileName: mediaFile.fileName,
        fileSize: mediaFile.fileSize,
        mimeType: mediaFile.mimeType,
        type: mediaFile.type,
        supabasePath: mediaFile.supabasePath
        // Explicitly exclude: url (blob URLs), file (File objects)
      };
      
      console.log('Cleaning comment media file for database storage:', {
        originalUrl: mediaFile.url,
        hasFile: !!mediaFile.file,
        supabasePath: mediaFile.supabasePath,
        cleanedFile
      });
      
      return cleanedFile;
    })
  }));

  return {
    user_id: userId,
    content: post.content,
    scheduled_time: post.scheduledTime,
    status: post.status,
    media_files: cleanMediaFiles,
    comments: cleanComments,
    page_id: post.pageId,
    page_name: post.pageName,
    page_access_token: post.pageAccessToken,
    post_type: post.postType || 'standard',
    background_style: post.backgroundStyle
  };
}

// Upload media file to Supabase Storage
export async function uploadMediaToSupabase(file: File, userId: string): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
  const filePath = `${userId}/${fileName}`;

  console.log(`Uploading media file to Supabase: ${filePath}`);

  const { error } = await supabase.storage
    .from('media-files')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false
    });

  if (error) {
    console.error('Error uploading media to Supabase:', error);
    throw new Error(`Failed to upload ${file.name}: ${error.message}`);
  }

  console.log(`Successfully uploaded media file: ${filePath}`);
  return filePath;
}

// Get all posts for the current user
export async function getUserPosts(): Promise<Post[]> {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    console.log('No user logged in, cannot fetch posts.');
    return [];
  }

  const { data, error } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('user_id', user.id)
    .order('scheduled_time', { ascending: true });

  if (error) {
    console.error('Error fetching posts:', error);
    throw error;
  }

  console.log(`Fetched ${data?.length || 0} posts from Supabase`);
  return data ? data.map(convertSupabasePostToPost) : [];
}

// Save a new post to Supabase
export async function savePostToSupabase(post: Post): Promise<Post> {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error('User not authenticated.');
  }

  // Upload media files to Supabase Storage first
  const updatedMediaFiles: MediaFile[] = [];
  
  if (post.mediaFiles && post.mediaFiles.length > 0) {
    console.log(`Uploading ${post.mediaFiles.length} media files to Supabase Storage...`);
    
    for (const mediaFile of post.mediaFiles) {
      try {
        // Only upload if we don't already have a Supabase path
        if (!mediaFile.supabasePath && mediaFile.file) {
          const supabasePath = await uploadMediaToSupabase(mediaFile.file, user.id);
          updatedMediaFiles.push({
            ...mediaFile,
            supabasePath,
            // Remove the File object for storage (keep URL for immediate use)
            file: undefined as any
          });
        } else {
          // Keep existing media file as-is
          updatedMediaFiles.push(mediaFile);
        }
      } catch (error) {
        console.error(`Failed to upload media file ${mediaFile.fileName}:`, error);
        throw error;
      }
    }
  }

  // Upload comment media files to Supabase Storage
  const updatedComments = [];
  
  if (post.comments && post.comments.length > 0) {
    console.log(`Processing ${post.comments.length} comments for media uploads...`);
    
    for (const comment of post.comments) {
      const updatedCommentMediaFiles: MediaFile[] = [];
      
      if (comment.mediaFiles && comment.mediaFiles.length > 0) {
        console.log(`Uploading ${comment.mediaFiles.length} media files for comment ${comment.id}...`);
        
        for (const mediaFile of comment.mediaFiles) {
          try {
            // Only upload if we don't already have a Supabase path
            if (!mediaFile.supabasePath && mediaFile.file) {
              const supabasePath = await uploadMediaToSupabase(mediaFile.file, user.id);
              updatedCommentMediaFiles.push({
                ...mediaFile,
                supabasePath,
                // Remove the File object for storage
                file: undefined as any
              });
              console.log(`Successfully uploaded comment media: ${mediaFile.fileName} -> ${supabasePath}`);
            } else {
              // Keep existing media file as-is
              updatedCommentMediaFiles.push(mediaFile);
            }
          } catch (error) {
            console.error(`Failed to upload comment media file ${mediaFile.fileName}:`, error);
            throw error;
          }
        }
      }
      
      updatedComments.push({
        ...comment,
        mediaFiles: updatedCommentMediaFiles
      });
    }
  } else {
    updatedComments.push(...(post.comments || []));
  }

  // Create post with updated media files
  const postToSave = {
    ...post,
    mediaFiles: updatedMediaFiles,
    comments: updatedComments
  };

  const supabasePost = convertPostToSupabasePost(postToSave, user.id);

  const { data, error } = await supabase
    .from('scheduled_posts')
    .insert([supabasePost])
    .select()
    .single();

  if (error) {
    console.error('Error saving post to Supabase:', error);
    throw error;
  }

  console.log('Post saved successfully to Supabase:', data.id);
  return convertSupabasePostToPost(data);
}

// Update an existing post in Supabase
export async function updatePostInSupabase(postId: string, updates: Partial<Post>): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error('User not authenticated.');
  }

  // Handle media file uploads if there are new files
  let updatedMediaFiles = updates.mediaFiles;
  
  if (updates.mediaFiles && updates.mediaFiles.length > 0) {
    updatedMediaFiles = [];
    
    for (const mediaFile of updates.mediaFiles) {
      try {
        // Only upload if we don't already have a Supabase path
        if (!mediaFile.supabasePath && mediaFile.file) {
          const supabasePath = await uploadMediaToSupabase(mediaFile.file, user.id);
          updatedMediaFiles.push({
            ...mediaFile,
            supabasePath,
            file: undefined as any
          });
        } else {
          updatedMediaFiles.push(mediaFile);
        }
      } catch (error) {
        console.error(`Failed to upload media file ${mediaFile.fileName}:`, error);
        throw error;
      }
    }
  }

  // Handle comment media file uploads if there are new files
  let updatedComments = updates.comments;
  
  if (updates.comments && updates.comments.length > 0) {
    updatedComments = [];
    
    for (const comment of updates.comments) {
      const updatedCommentMediaFiles: MediaFile[] = [];
      
      if (comment.mediaFiles && comment.mediaFiles.length > 0) {
        for (const mediaFile of comment.mediaFiles) {
          try {
            // Only upload if we don't already have a Supabase path
            if (!mediaFile.supabasePath && mediaFile.file) {
              const supabasePath = await uploadMediaToSupabase(mediaFile.file, user.id);
              updatedCommentMediaFiles.push({
                ...mediaFile,
                supabasePath,
                file: undefined as any
              });
              console.log(`Successfully uploaded comment media during update: ${mediaFile.fileName} -> ${supabasePath}`);
            } else {
              updatedCommentMediaFiles.push(mediaFile);
            }
          } catch (error) {
            console.error(`Failed to upload comment media file ${mediaFile.fileName}:`, error);
            throw error;
          }
        }
      }
      
      updatedComments.push({
        ...comment,
        mediaFiles: updatedCommentMediaFiles
      });
    }
  }
  const updateData: any = {
    updated_at: new Date().toISOString()
  };

  // Map Post fields to Supabase fields
  if (updates.content !== undefined) updateData.content = updates.content;
  if (updates.scheduledTime !== undefined) updateData.scheduled_time = updates.scheduledTime;
  if (updates.status !== undefined) updateData.status = updates.status;
  if (updatedMediaFiles !== undefined) updateData.media_files = updatedMediaFiles;
  if (updatedComments !== undefined) updateData.comments = updatedComments;
  if (updates.pageId !== undefined) updateData.page_id = updates.pageId;
  if (updates.pageName !== undefined) updateData.page_name = updates.pageName;
  if (updates.pageAccessToken !== undefined) updateData.page_access_token = updates.pageAccessToken;
  if (updates.postType !== undefined) updateData.post_type = updates.postType;
  if (updates.backgroundStyle !== undefined) updateData.background_style = updates.backgroundStyle;

  const { error } = await supabase
    .from('scheduled_posts')
    .update(updateData)
    .eq('id', postId)
    .eq('user_id', user.id);

  if (error) {
    console.error('Error updating post in Supabase:', error);
    throw error;
  }

  console.log('Post updated successfully in Supabase:', postId);
}

// Delete a post from Supabase
export async function deletePostFromSupabase(postId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error('User not authenticated.');
  }

  // First, get the post to clean up media files
  const { data: post, error: fetchError } = await supabase
    .from('scheduled_posts')
    .select('media_files')
    .eq('id', postId)
    .eq('user_id', user.id)
    .single();

  if (fetchError) {
    console.error('Error fetching post for deletion:', fetchError);
    // Continue with deletion even if we can't fetch media files
  }

  // Clean up media files from storage
  if (post?.media_files && Array.isArray(post.media_files)) {
    for (const mediaFile of post.media_files) {
      if (mediaFile.supabasePath) {
        try {
          await supabase.storage
            .from('media-files')
            .remove([mediaFile.supabasePath]);
          console.log(`Deleted media file: ${mediaFile.supabasePath}`);
        } catch (error) {
          console.error(`Failed to delete media file ${mediaFile.supabasePath}:`, error);
          // Continue with post deletion even if media cleanup fails
        }
      }
    }
  }

  // Delete the post
  const { error } = await supabase
    .from('scheduled_posts')
    .delete()
    .eq('id', postId)
    .eq('user_id', user.id);

  if (error) {
    console.error('Error deleting post from Supabase:', error);
    throw error;
  }

  console.log('Post deleted successfully from Supabase:', postId);
}