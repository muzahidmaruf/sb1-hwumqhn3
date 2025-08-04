import { FacebookUser } from '../types';

declare global {
  interface Window {
    FB: any;
    fbAsyncInit: () => void;
  }
}

export class FacebookAuth {
  private static instance: FacebookAuth;
  private isInitialized = false;
  private appId: string;

  private constructor(appId: string) {
    this.appId = appId;
  }

  public static getInstance(appId: string): FacebookAuth {
    if (!FacebookAuth.instance) {
      FacebookAuth.instance = new FacebookAuth(appId);
    }
    return FacebookAuth.instance;
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    return new Promise((resolve) => {
      // Load Facebook SDK
      window.fbAsyncInit = () => {
        window.FB.init({
          appId: this.appId,
          cookie: true,
          xfbml: true,
          version: 'v18.0'
        });
        this.isInitialized = true;
        resolve();
      };

      // Load the SDK asynchronously
      const script = document.createElement('script');
      script.async = true;
      script.defer = true;
      script.crossOrigin = 'anonymous';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      document.head.appendChild(script);
    });
  }

  public async login(): Promise<FacebookUser> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    return new Promise((resolve, reject) => {
      window.FB.login((response: any) => {
        if (response.authResponse) {
          this.getUserInfo(response.authResponse.accessToken)
            .then(resolve)
            .catch(reject);
        } else {
          reject(new Error('User cancelled login or did not fully authorize.'));
        }
      }, { 
        scope: 'pages_manage_posts' 
      });
    });
  }

  public async logout(): Promise<void> {
    return new Promise((resolve) => {
      window.FB.logout(() => {
        resolve();
      });
    });
  }

  public async getLoginStatus(): Promise<FacebookUser | null> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    return new Promise((resolve) => {
      window.FB.getLoginStatus((response: any) => {
        if (response.status === 'connected') {
          this.getUserInfo(response.authResponse.accessToken)
            .then(resolve)
            .catch(() => resolve(null));
        } else {
          resolve(null);
        }
      });
    });
  }

  private async getUserInfo(accessToken: string): Promise<FacebookUser> {
    return new Promise((resolve, reject) => {
      window.FB.api('/me', { fields: 'name,email,picture' }, (response: any) => {
        if (response && !response.error) {
          resolve({
            ...response,
            accessToken
          });
        } else {
          reject(new Error('Failed to get user info'));
        }
      });
    });
  }

  public async publishPost(content: string, accessToken: string, mediaIds?: string[]): Promise<any> {
    return new Promise((resolve, reject) => {
      const postData: any = {
        message: content,
        access_token: accessToken
      };

      // Add media if provided
      if (mediaIds && mediaIds.length > 0) {
        if (mediaIds.length === 1) {
          postData.object_attachment = mediaIds[0];
        } else {
          postData.attached_media = mediaIds.map(id => ({ media_fbid: id }));
        }
      }

      window.FB.api('/me/feed', 'POST', postData, (response: any) => {
        if (response && !response.error) {
          resolve(response);
        } else {
          reject(new Error(response?.error?.message || 'Failed to publish post'));
        }
      });
    });
  }

  public async uploadMedia(file: File, accessToken: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('source', file);
      formData.append('access_token', accessToken);
      formData.append('published', 'false'); // Upload as unpublished media

      window.FB.api('/me/photos', 'POST', formData, (response: any) => {
        if (response && !response.error) {
          resolve(response.id);
        } else {
          reject(new Error(response?.error?.message || 'Failed to upload media'));
        }
      });
    });
  }

  public async getPages(accessToken: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      window.FB.api('/me/accounts', { access_token: accessToken }, (response: any) => {
        if (response && !response.error) {
          resolve(response.data || []);
        } else {
          reject(new Error('Failed to get pages'));
        }
      });
    });
  }
}