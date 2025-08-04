export interface FacebookUser {
  id: string;
  name: string;
  email?: string;
  picture?: {
    data: {
      url: string;
    };
  };
  accessToken: string;
}

export interface FacebookPage {
  id: string;
  name: string;
  access_token: string;
  category: string;
  picture?: {
    data: {
      url: string;
    };
  };
}

export class FacebookAuthService {
  private static instance: FacebookAuthService;
  private appId: string;
  private initPromise: Promise<void> | null = null;

  private constructor(appId: string) {
    this.appId = appId;
  }

  static getInstance(appId: string): FacebookAuthService {
    if (!FacebookAuthService.instance || FacebookAuthService.instance.appId !== appId) {
      FacebookAuthService.instance = new FacebookAuthService(appId);
    }
    return FacebookAuthService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      // Load Facebook SDK
      if (document.getElementById('facebook-jssdk')) {
        if (window.FB) {
          resolve();
        } else {
          // SDK script exists but FB not ready, wait for it
          window.fbAsyncInit = () => {
            window.FB.init({
              appId: this.appId,
              cookie: true,
              xfbml: true,
              version: 'v18.0'
            });
            resolve();
          };
        }
        return;
      }

      // Set up fbAsyncInit callback before loading the script
      window.fbAsyncInit = () => {
        window.FB.init({
          appId: this.appId,
          cookie: true,
          xfbml: true,
          version: 'v18.0'
        });
        resolve();
      };

      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      script.crossOrigin = 'anonymous';

      script.onerror = () => {
        this.initPromise = null; // Reset so it can be retried
        reject(new Error('Failed to load Facebook SDK'));
      };

      document.head.appendChild(script);
    });

    return this.initPromise;
  }

  async login(): Promise<FacebookUser> {
    await this.initialize();

    return new Promise((resolve, reject) => {
      window.FB.login((response: any) => {
        console.log('Facebook login response:', response);
        
        if (response.authResponse) {
          console.log('Login successful, getting user info...');
          this.getCurrentUser().then((user) => {
            console.log('User info retrieved:', user);
            resolve({
              ...user,
              accessToken: response.authResponse.accessToken
            });
          }).catch(reject);
        } else {
          console.error('Facebook login failed:', response);
          reject(new Error(response.error || 'Facebook login was cancelled or failed'));
        }
      }, { 
        scope: 'pages_manage_posts,pages_read_engagement,pages_show_list,pages_manage_engagement'
      });
    });
  }

  async getCurrentUser(): Promise<FacebookUser> {
    await this.initialize();

    return new Promise((resolve, reject) => {
      window.FB.api('/me', { fields: 'id,name,email,picture' }, (response: any) => {
        if (response && !response.error) {
          resolve(response);
        } else {
          reject(new Error(response?.error?.message || 'Failed to get user info'));
        }
      });
    });
  }

  async getPages(accessToken: string): Promise<FacebookPage[]> {
    await this.initialize();

    return new Promise((resolve, reject) => {
      console.log('Fetching pages with access token:', accessToken ? 'Present' : 'Missing');
      
      window.FB.api('/me/accounts', { 
        fields: 'id,name,access_token,category,picture',
        access_token: accessToken
      }, (response: any) => {
        console.log('Facebook pages API response:', response);
        
        if (response && response.data && !response.error) {
          console.log('Available pages:', response.data);
          resolve(response.data);
        } else {
          console.error('Facebook pages API error:', response?.error);
          const errorMessage = response?.error?.message || 'Failed to get user pages';
          const errorCode = response?.error?.code;
          
          // Handle specific error cases
          if (errorCode === 190) {
            reject(new Error('Access token expired. Please reconnect your Facebook account.'));
          } else if (errorCode === 200) {
            reject(new Error('Insufficient permissions. Please reconnect with proper permissions.'));
          } else {
            reject(new Error(`${errorMessage} (Code: ${errorCode || 'Unknown'})`));
          }
        }
      });
    });
  }

  async publishPost(
    message: string,
    pageAccessToken: string,
    pageId: string,
    mediaIds?: string[],
    backgroundThemeId?: string
  ): Promise<any> {
    await this.initialize();

    console.log('=== FACEBOOK POST DEBUG START ===');
    console.log('Publishing post with full details:', {
      messageLength: message.length,
      messagePreview: message.substring(0, 100) + (message.length > 100 ? '...' : ''),
      pageId,
      pageAccessToken: pageAccessToken ? `${pageAccessToken.substring(0, 10)}...` : 'MISSING',
      mediaIds,
      mediaCount: mediaIds?.length || 0,
      backgroundThemeId,
      hasBackgroundTheme: !!backgroundThemeId
    });

    return new Promise((resolve, reject) => {
      const postData: any = {
        message,
        access_token: pageAccessToken
      };

      // Add media if provided
      if (mediaIds && mediaIds.length > 0) {
        console.log('Adding media to post - Media IDs:', mediaIds);
        
        // Validate media IDs before using them
        const invalidMediaIds = mediaIds.filter(id => !id || typeof id !== 'string' || id.trim() === '');
        if (invalidMediaIds.length > 0) {
          console.error('❌ INVALID MEDIA IDs DETECTED:', invalidMediaIds);
          reject(new Error('Invalid media IDs detected. Some media files may have failed to upload.'));
          return;
        }
        
        // Ensure all media IDs are strings and trimmed
        const cleanMediaIds = mediaIds.map(id => id.toString().trim()).filter(id => id.length > 0);
        console.log('Cleaned media IDs:', cleanMediaIds);
        
        // Always use attached_media format for consistency
        postData.attached_media = cleanMediaIds.map(id => ({ media_fbid: id }));
        console.log('Using attached_media format:', postData.attached_media);
      }
      
      // Add background theme if provided
      if (backgroundThemeId && backgroundThemeId.trim()) {
        postData.text_format_preset_id = backgroundThemeId.trim();
        console.log('Adding background theme:', backgroundThemeId);
      }
      
      console.log('=== FINAL POST DATA ===');
      console.log('Complete postData object:', JSON.stringify(postData, null, 2));
      console.log('API Endpoint:', `/${pageId}/feed`);
      console.log('Method: POST');
      

      window.FB.api(`/${pageId}/feed`, 'POST', postData, (response: any) => {
        console.log('=== FACEBOOK API RESPONSE ===');
        console.log('Raw response:', JSON.stringify(response, null, 2));
        
        if (response && response.id && !response.error) {
          console.log('✅ Post published successfully with ID:', response.id);
          console.log('=== FACEBOOK POST DEBUG END ===');
          resolve(response);
        } else {
          console.error('❌ FACEBOOK API ERROR DETAILS:');
          console.error('Full error object:', JSON.stringify(response?.error, null, 2));
          
          const errorMessage = response?.error?.message || 'Failed to publish post';
          const errorCode = response?.error?.code;
          const errorType = response?.error?.type;
          const errorSubcode = response?.error?.error_subcode;
          const errorUserTitle = response?.error?.error_user_title;
          const errorUserMsg = response?.error?.error_user_msg;
          const fbtrace = response?.error?.fbtrace_id;
          
          console.error('Error breakdown:', {
            message: errorMessage,
            code: errorCode,
            type: errorType,
            subcode: errorSubcode,
            userTitle: errorUserTitle,
            userMessage: errorUserMsg,
            traceId: fbtrace
          });
          
          // Specific error code analysis
          if (errorCode === 1) {
            console.error('ERROR CODE 1 ANALYSIS:');
          }
          
          let detailedError = `Facebook API Error: ${errorMessage}`;
          if (errorCode) detailedError += ` (Code: ${errorCode})`;
          if (errorType) detailedError += ` (Type: ${errorType})`;
          if (errorSubcode) detailedError += ` (Subcode: ${errorSubcode})`;
          if (fbtrace) detailedError += ` (Trace: ${fbtrace})`;
          
          console.log('=== FACEBOOK POST DEBUG END ===');
          
          reject(new Error(detailedError));
        }
      });
    });
  }

  async uploadMedia(
    file: File,
    pageAccessToken: string,
    pageId: string
  ): Promise<string> {
    // Defensive check for undefined file object
    if (!file) {
      throw new Error('File object is undefined. Cannot upload media without a valid File object.');
    }

    await this.initialize();

    console.log('=== FACEBOOK MEDIA UPLOAD DEBUG START ===');
    console.log('Media upload details:', {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      pageId,
      pageAccessToken: pageAccessToken ? `${pageAccessToken.substring(0, 10)}...` : 'MISSING',
      fileSizeFormatted: `${(file.size / 1024 / 1024).toFixed(2)} MB`
    });

    // Validate file before upload
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      console.error('❌ Invalid file type:', file.type);
      throw new Error(`Invalid file type: ${file.type}. Only images and videos are supported.`);
    }

    if (file.size > 100 * 1024 * 1024) { // 100MB limit
      console.error('❌ File too large:', file.size, 'bytes');
      throw new Error(`File too large: ${file.name}. Maximum size is 100MB.`);
    }

    // Additional validation for common problematic file types
    const problematicTypes = ['image/bmp', 'image/tiff', 'video/avi'];
    if (problematicTypes.includes(file.type)) {
      console.warn('⚠️ Potentially problematic file type:', file.type);
    }
    try {
      // Create FormData object for multipart/form-data request
      const formData = new FormData();
      formData.append('source', file);
      formData.append('access_token', pageAccessToken);
      formData.append('published', 'false'); // Upload as unpublished media

      console.log('FormData contents:');
      for (const [key, value] of formData.entries()) {
        if (key === 'source') {
          console.log(`${key}: File(${file.name}, ${file.size} bytes, ${file.type})`);
        } else if (key === 'access_token') {
          console.log(`${key}: ${value.toString().substring(0, 10)}...`);
        } else {
          console.log(`${key}: ${value}`);
        }
      }

      // Determine endpoint based on file type
      const endpoint = file.type.startsWith('video/') ? 'videos' : 'photos';
      const apiUrl = `https://graph.facebook.com/v18.0/${pageId}/${endpoint}`;
      
      console.log('Upload endpoint:', apiUrl);
      console.log('HTTP Method: POST');
      console.log('Content-Type: multipart/form-data (auto-set by browser)');

      // Use fetch API for better control over multipart/form-data
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData
        // Note: Don't set Content-Type header - let fetch set it automatically for FormData
      });

      console.log('HTTP Response Status:', response.status, response.statusText);
      console.log('Response Headers:', Object.fromEntries(response.headers.entries()));

      const result = await response.json();
      console.log('=== FACEBOOK UPLOAD API RESPONSE ===');
      console.log('Raw response:', JSON.stringify(result, null, 2));

      if (result && result.id && !result.error) {
        console.log('✅ Media uploaded successfully with ID:', result.id);
        
        // Validate the returned media ID
        if (typeof result.id !== 'string' || result.id.trim() === '') {
          console.error('❌ Invalid media ID returned:', result.id);
          throw new Error('Facebook returned an invalid media ID');
        }
        
        console.log('=== FACEBOOK MEDIA UPLOAD DEBUG END ===');
        return result.id.toString().trim();
      } else {
        console.error('❌ FACEBOOK UPLOAD ERROR DETAILS:');
        console.error('Full error object:', JSON.stringify(result?.error, null, 2));
        
        let errorMessage = 'Failed to upload media';
        let errorDetails = '';
        
        if (result?.error) {
          errorMessage = result.error.message || errorMessage;
          const errorCode = result.error.code;
          const errorType = result.error.type;
          const errorSubcode = result.error.error_subcode;
          const fbtrace = result.error.fbtrace_id;
          
          console.error('Upload error breakdown:', {
            message: errorMessage,
            code: errorCode,
            type: errorType,
            subcode: errorSubcode,
            traceId: fbtrace
          });
          
          errorDetails = ` (Code: ${errorCode}`;
          if (errorType) errorDetails += `, Type: ${errorType}`;
          if (errorSubcode) errorDetails += `, Subcode: ${errorSubcode}`;
          if (fbtrace) errorDetails += `, Trace: ${fbtrace}`;
          errorDetails += ')';
          
          // Provide specific guidance for common errors
          if (errorCode === 1) {
            console.error('UPLOAD ERROR CODE 1 ANALYSIS:');
            console.error('- Generic API error during media upload');
            console.error('- Possible causes:');
            console.error('  * Invalid page access token');
            console.error('  * Insufficient permissions for media upload');
            console.error('  * File format not supported by Facebook');
            console.error('  * File corrupted or unreadable');
            console.error('  * File size too large for Facebook processing');
            console.error('  * Network/connectivity issues');
            console.error('- Current upload analysis:');
            console.error('  * File type supported:', file.type.startsWith('image/') || file.type.startsWith('video/'));
            console.error('  * File size OK:', file.size <= 100 * 1024 * 1024);
            console.error('  * Page ID format:', /^\d+$/.test(pageId));
            console.error('  * Token present:', !!pageAccessToken);
            errorMessage += '. This file may be corrupted, in an unsupported format, or too large for Facebook to process. Try a different file or convert to a standard format (JPG, PNG, MP4).';
          } else if (errorCode === 100) {
            errorMessage += '. Invalid parameter or missing required field.';
          } else if (errorCode === 200) {
            errorMessage += '. Insufficient permissions to perform this action.';
          } else if (errorCode === 324) {
            errorMessage += '. The file was not received properly. Please try again.';
          }
        }
        
        console.log('=== FACEBOOK MEDIA UPLOAD DEBUG END ===');
        throw new Error(`${errorMessage}${errorDetails}`);
      }
    } catch (error) {
      console.error('=== UPLOAD EXCEPTION ===');
      console.error('Exception details:', error);
      console.log('=== FACEBOOK MEDIA UPLOAD DEBUG END ===');
      
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error('Network error occurred during media upload');
      }
    }
  }

  async publishComment(
    postId: string,
    commentText: string,
    pageAccessToken: string,
    mediaIds?: string[]
  ): Promise<any> {
    await this.initialize();

    console.log('=== FACEBOOK COMMENT PUBLISH DEBUG START ===');
    console.log(`Publishing comment to Facebook post ${postId}:`, {
      postId,
      commentLength: commentText.length,
      hasAccessToken: !!pageAccessToken,
      mediaCount: mediaIds?.length || 0,
      accessTokenPreview: pageAccessToken ? `${pageAccessToken.substring(0, 15)}...` : 'MISSING',
      commentPreview: commentText.substring(0, 100) + (commentText.length > 100 ? '...' : '')
    });
    
    return new Promise((resolve, reject) => {
      const commentData: any = {
        message: commentText,
        access_token: pageAccessToken
      };

      // Add media if provided
      if (mediaIds && mediaIds.length > 0) {
        console.log('Adding media to comment:', mediaIds);
        if (mediaIds.length === 1) {
          commentData.attachment_id = mediaIds[0];
          console.log('Using single media attachment:', mediaIds[0]);
        } else {
          // For multiple media files, use the first one (Facebook comments support one media attachment)
          commentData.attachment_id = mediaIds[0];
          console.log('Note: Facebook comments support only one media attachment. Using first media file:', mediaIds[0]);
        }
      }

      console.log('=== FINAL COMMENT DATA ===');
      console.log('Complete commentData object:', JSON.stringify(commentData, null, 2));
      console.log('API Endpoint:', `/${postId}/comments`);
      console.log('Method: POST');

      window.FB.api(`/${postId}/comments`, 'POST', commentData, (response: any) => {
        console.log('=== FACEBOOK COMMENT API RESPONSE ===');
        console.log('Raw response:', JSON.stringify(response, null, 2));
        
        if (response && response.id && !response.error) {
          console.log('✅ Comment published successfully with ID:', response.id);
          console.log('=== FACEBOOK COMMENT PUBLISH DEBUG END ===');
          resolve(response);
        } else {
          console.error('❌ FACEBOOK COMMENT API ERROR DETAILS:');
          console.error('Full error object:', JSON.stringify(response?.error, null, 2));
          
          const errorMessage = response?.error?.message || 'Failed to publish comment';
          const errorCode = response?.error?.code;
          const errorType = response?.error?.type;
          const errorSubcode = response?.error?.error_subcode;
          const fbtrace = response?.error?.fbtrace_id;
          
          console.error('Comment error breakdown:', {
            message: errorMessage,
            code: errorCode,
            type: errorType,
            subcode: errorSubcode,
            traceId: fbtrace,
            postId,
            commentPreview: commentText.substring(0, 100) + '...',
            hasValidToken: !!pageAccessToken && pageAccessToken.length > 50
          });
          
          // Provide specific guidance for common comment errors
          let detailedError = `Facebook Comment API Error: ${errorMessage}`;
          if (errorCode) detailedError += ` (Code: ${errorCode})`;
          if (errorType) detailedError += ` (Type: ${errorType})`;
          if (errorSubcode) detailedError += ` (Subcode: ${errorSubcode})`;
          if (fbtrace) detailedError += ` (Trace: ${fbtrace})`;
          
          // Common error code analysis for comments
          if (errorCode === 200) {
            detailedError += '. Insufficient permissions to comment on this post. Ensure pages_manage_engagement permission is granted.';
          } else if (errorCode === 100) {
            detailedError += '. Invalid parameter or missing required field for comment.';
          } else if (errorCode === 190) {
            detailedError += '. Access token expired or invalid. Please reconnect your Facebook account.';
          }
          
          console.log('=== FACEBOOK COMMENT PUBLISH DEBUG END ===');
          reject(new Error(detailedError));
        }
      });
    });
  }

  async logout(): Promise<void> {
    await this.initialize();

    return new Promise((resolve) => {
      window.FB.logout(() => {
        resolve();
      });
    });
  }

  async getLoginStatus(): Promise<FacebookUser | null> {
    await this.initialize();

    return new Promise((resolve) => {
      window.FB.getLoginStatus((response: any) => {
        if (response.status === 'connected') {
          this.getCurrentUser().then((user) => {
            resolve({
              ...user,
              accessToken: response.authResponse.accessToken
            });
          }).catch(() => resolve(null));
        } else {
          resolve(null);
        }
      });
    });
  }
}

// Extend Window interface for Facebook SDK
declare global {
  interface Window {
    FB: any;
    fbAsyncInit: () => void;
  }
}