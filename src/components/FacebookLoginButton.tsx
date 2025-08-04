import React, { useState, useEffect, useMemo } from 'react';
import { Facebook, User, LogOut, ChevronDown, CheckCircle, AlertCircle } from 'lucide-react';
import { FacebookUser, FacebookPage } from '../types';
import { FacebookAuthService } from '../utils/FacebookAuthService';

interface FacebookLoginButtonProps {
  appId: string;
  onUserChange: (user: FacebookUser | null) => void;
  onPageSelect: (page: FacebookPage | null) => void;
  selectedPage?: FacebookPage | null;
}

export default function FacebookLoginButton({ 
  appId, 
  onUserChange, 
  onPageSelect, 
  selectedPage 
}: FacebookLoginButtonProps) {
  const [user, setUser] = useState<FacebookUser | null>(null);
  const [pages, setPages] = useState<FacebookPage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const facebookAuth = useMemo(() => FacebookAuthService.getInstance(appId), [appId]);

  useEffect(() => {
    checkLoginStatus();
  }, [facebookAuth]);

  useEffect(() => {
    if (user && pages.length > 0 && !selectedPage) {
      // Auto-select first page if none selected
      const firstPage = pages[0];
      onPageSelect(firstPage);
    }
  }, [user, pages, selectedPage, onPageSelect]);

  const checkLoginStatus = async () => {
    try {
      setIsLoading(true);
      if (!facebookAuth || !(facebookAuth instanceof FacebookAuthService)) {
        console.error('FacebookAuth instance is not available');
        return;
      }
      const loggedInUser = await facebookAuth.getLoginStatus();
      if (loggedInUser) {
        setUser(loggedInUser);
        onUserChange(loggedInUser);
        await loadPages(loggedInUser.accessToken);
      }
    } catch (err) {
      console.error('Error checking login status:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async () => {
    try {
      setIsLoading(true);
      setError(null);
      if (!facebookAuth) {
        setError('Facebook authentication service is not available');
        return;
      }
      const loggedInUser = await facebookAuth.login();
      setUser(loggedInUser);
      onUserChange(loggedInUser);
      await loadPages(loggedInUser.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      console.error('Login error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      setIsLoading(true);
      if (!facebookAuth) {
        console.error('FacebookAuth instance is not available');
        return;
      }
      await facebookAuth.logout();
      setUser(null);
      setPages([]);
      onUserChange(null);
      onPageSelect(null);
      setError(null);
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPages = async (accessToken: string) => {
    try {
      setError(null);
      console.log('Loading pages for user...');
      if (!facebookAuth) {
        setError('Facebook authentication service is not available');
        return;
      }
      
      console.log('Calling getPages with token:', accessToken ? 'Present' : 'Missing');
      const userPages = await facebookAuth.getPages(accessToken);
      console.log('Loaded pages:', userPages);
      setPages(userPages);
      
      if (userPages.length === 0) {
        console.warn('No pages returned from Facebook API');
        setError('No Facebook pages found. You may need to create a Facebook page or ensure you have admin access to existing pages.');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load pages';
      console.error('Error loading pages:', err);
      setError(errorMessage);
      
      // If it's a token issue, clear the user to force re-login
      if (errorMessage.includes('Access token expired') || errorMessage.includes('Insufficient permissions')) {
        setUser(null);
        setPages([]);
        onUserChange(null);
        onPageSelect(null);
      }
    }
  };

  const handlePageSelect = (page: FacebookPage) => {
    onPageSelect(page);
    setIsDropdownOpen(false);
  };

  // Debug logging to help troubleshoot
  console.log('FacebookLoginButton state:', {
    user: !!user,
    pagesCount: pages.length,
    selectedPage: !!selectedPage,
    error
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <button
          onClick={handleLogin}
          disabled={isLoading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-3 px-4 rounded-lg flex items-center justify-center space-x-2 transition-colors"
        >
          <Facebook className="w-5 h-5" />
          <span>Connect with Facebook</span>
        </button>
        
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-red-800 font-medium">Connection Failed</p>
              <p className="text-red-700 text-sm mt-1">{error}</p>
            </div>
          </div>
        )}
        
        {/* Debug Information */}
        {user && pages.length > 0 && (
          <div className="mt-4 bg-gray-50 border border-gray-200 rounded-lg p-3">
            <details>
              <summary className="text-sm font-medium text-gray-700 cursor-pointer">Debug Information</summary>
              <div className="mt-2 text-xs text-gray-600">
                <p><strong>User ID:</strong> {user.id}</p>
                <p><strong>Access Token:</strong> {user.accessToken ? 'Present' : 'Missing'}</p>
                <p><strong>Pages Found:</strong> {pages.length}</p>
                {selectedPage && (
                  <>
                    <p><strong>Selected Page ID:</strong> {selectedPage.id}</p>
                    <p><strong>Page Access Token:</strong> {selectedPage.access_token ? 'Present' : 'Missing'}</p>
                  </>
                )}
              </div>
            </details>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* User Info */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-center space-x-3">
          <CheckCircle className="w-5 h-5 text-green-500" />
          <div className="flex-1">
            <p className="font-medium text-green-900">Connected to Facebook</p>
            <p className="text-green-700 text-sm">Logged in as {user.name}</p>
          </div>
          <img
            src={user.picture?.data?.url}
            alt={user.name}
            className="w-10 h-10 rounded-full"
          />
        </div>
      </div>

      {/* Page Selection */}
      {user && pages.length > 0 && (
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">
            Select Facebook Page to Post To:
          </label>
          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-left flex items-center justify-between hover:border-gray-400 transition-colors"
            >
              <div className="flex items-center space-x-3">
                {selectedPage?.picture?.data?.url ? (
                  <img
                    src={selectedPage.picture.data.url}
                    alt={selectedPage.name}
                    className="w-6 h-6 rounded-full"
                  />
                ) : (
                  <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                    <Facebook className="w-4 h-4 text-white" />
                  </div>
                )}
                <div>
                  <p className="font-medium text-gray-900">
                    {selectedPage?.name || 'Select a page...'}
                  </p>
                  {selectedPage?.category && (
                    <p className="text-sm text-gray-500">{selectedPage.category}</p>
                  )}
                </div>
              </div>
              <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${
                isDropdownOpen ? 'rotate-180' : ''
              }`} />
            </button>

            {isDropdownOpen && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {pages.map((page) => (
                  <button
                    key={page.id}
                    onClick={() => handlePageSelect(page)}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center space-x-3 transition-colors"
                  >
                    {page.picture?.data?.url ? (
                      <img
                        src={page.picture.data.url}
                        alt={page.name}
                        className="w-8 h-8 rounded-full"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                        <Facebook className="w-4 h-4 text-white" />
                      </div>
                    )}
                    <div>
                      <p className="font-medium text-gray-900">{page.name}</p>
                      <p className="text-sm text-gray-500">{page.category}</p>
                    </div>
                    {selectedPage?.id === page.id && (
                      <CheckCircle className="w-5 h-5 text-green-500 ml-auto" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {user && pages.length === 0 && !isLoading && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-yellow-800 font-medium">No Facebook Pages Available</p>
              <p className="text-yellow-700 text-sm mt-1">
                To use this tool, you need to be an admin of at least one Facebook page.
              </p>
              <p className="text-yellow-700 text-sm mt-2">
                <strong>Steps to fix this:</strong>
                <br />
                1. Create a Facebook page at <a href="https://facebook.com/pages/create" target="_blank" rel="noopener noreferrer" className="underline">facebook.com/pages/create</a>
                <br />
                2. Make sure you're an admin of the page
                <br />
                3. Disconnect and reconnect your Facebook account
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Logout Button */}
      {user && (
        <div className="space-y-4">
          {pages.length > 0 && (
            <button
              onClick={() => loadPages(user.accessToken)}
              className="w-full bg-blue-100 hover:bg-blue-200 text-blue-700 font-medium py-2 px-4 rounded-lg flex items-center justify-center space-x-2 transition-colors"
            >
              <span>Refresh Pages</span>
            </button>
          )}
          
          <button
            onClick={handleLogout}
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-4 rounded-lg flex items-center justify-center space-x-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Disconnect Facebook</span>
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-red-800 font-medium">Error</p>
            <p className="text-red-700 text-sm mt-1">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}