import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Image, Video, File, AlertCircle, CheckCircle } from 'lucide-react';
import { MediaFile } from '../types';

interface MediaUploaderProps {
  mediaFiles: MediaFile[];
  onMediaAdd: (files: MediaFile[]) => void;
  onMediaRemove: (fileId: string) => void;
  maxFiles?: number;
  onUploadProgress?: (fileId: string, progress: number) => void;
  uploadingFiles?: Set<string>;
}

export default function MediaUploader({ 
  mediaFiles, 
  onMediaAdd, 
  onMediaRemove, 
  maxFiles = 10,
  onUploadProgress,
  uploadingFiles = new Set()
}: MediaUploaderProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    console.log('Files dropped:', acceptedFiles.map(f => ({ name: f.name, size: f.size, type: f.type })));
    
    // Validate file types and sizes
    const validFiles = acceptedFiles.filter(file => {
      const isValidType = file.type.startsWith('image/') || file.type.startsWith('video/');
      const isValidSize = file.size <= 100 * 1024 * 1024; // 100MB limit
      
      if (!isValidType) {
        console.warn(`Invalid file type: ${file.name} (${file.type})`);
        alert(`Invalid file type: ${file.name}. Please upload images or videos only.`);
        return false;
      }
      
      if (!isValidSize) {
        console.warn(`File too large: ${file.name} (${file.size} bytes)`);
        alert(`File too large: ${file.name}. Maximum size is 100MB.`);
        return false;
      }
      
      return true;
    });
    
    const newMediaFiles: MediaFile[] = acceptedFiles.map(file => ({
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith('video/') ? 'video' : 'image',
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type
    }));
    
    console.log('Created media files:', newMediaFiles.map(f => ({ id: f.id, type: f.type, name: f.file.name })));
    onMediaAdd(newMediaFiles);
  }, [onMediaAdd]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp'],
      'video/*': ['.mp4', '.mov', '.avi', '.mkv', '.webm']
    },
    maxFiles: maxFiles - mediaFiles.length,
    disabled: mediaFiles.length >= maxFiles
  });

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (type: 'image' | 'video') => {
    return type === 'video' ? Video : Image;
  };

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      {mediaFiles.length < maxFiles && (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
            isDragActive
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
        >
          <input {...getInputProps()} />
          <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          {isDragActive ? (
            <p className="text-blue-600">Drop the files here...</p>
          ) : (
            <div>
              <p className="text-gray-600 mb-1">
                Drag & drop images or videos here, or click to select
              </p>
              <p className="text-sm text-gray-500">
                Supports: JPG, PNG, GIF, WebP, MP4, MOV, AVI, MKV, WebM
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Max {maxFiles} files • {maxFiles - mediaFiles.length} remaining
              </p>
            </div>
          )}
        </div>
      )}
      
      {/* Upload Info */}
      {mediaFiles.some(file => file.fileSize > 25 * 1024 * 1024) && (
        <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-blue-800 text-sm font-medium">Large File Upload</p>
              <p className="text-blue-700 text-xs mt-1">
                Files over 25MB will use Facebook's Resumable Upload API for better reliability and can be resumed if interrupted.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Uploaded Files */}
      {mediaFiles.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-gray-700">
            Uploaded Media ({mediaFiles.length}/{maxFiles})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mediaFiles.map((mediaFile) => {
              const Icon = getFileIcon(mediaFile.type);
              return (
                <div
                  key={mediaFile.id}
                  className="bg-gray-50 rounded-lg p-3 flex items-center space-x-3"
                >
                  {/* Preview */}
                  <div className="flex-shrink-0">
                    {mediaFile.type === 'image' ? (
                      <img
                        src={mediaFile.url}
                        alt="Preview"
                        className="w-12 h-12 object-cover rounded"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-gray-200 rounded flex items-center justify-center">
                        <Video className="w-6 h-6 text-gray-500" />
                      </div>
                    )}
                  </div>

                  {/* File Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {mediaFile.fileName}
                    </p>
                    <div className="flex items-center space-x-2 text-xs text-gray-500">
                      <Icon className="w-3 h-3" />
                      <span className="capitalize">{mediaFile.type}</span>
                      <span>•</span>
                      <span>{formatFileSize(mediaFile.fileSize)}</span>
                    </div>
                  </div>

                  {/* Remove Button */}
                  <button
                    onClick={() => onMediaRemove(mediaFile.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  
                  {/* Upload Progress */}
                  {uploadingFiles.has(mediaFile.id) && (
                    <div className="mt-2">
                      <div className="flex items-center space-x-2 text-xs text-blue-600">
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600"></div>
                        <span>Uploading...</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}