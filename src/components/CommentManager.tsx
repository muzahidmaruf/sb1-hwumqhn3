import React from 'react';
import { Clock, Trash2, MessageSquare, Image, Video, Plus, X } from 'lucide-react';
import { Comment } from '../types';
import MediaUploader from './MediaUploader';

interface CommentManagerProps {
  comments: Comment[];
  postScheduledTime: string;
  onUpdateComment: (commentId: string, updatedComment: Partial<Comment>) => void;
  onRemoveComment: (commentId: string) => void;
}

export default function CommentManager({ 
  comments, 
  postScheduledTime, 
  onUpdateComment, 
  onRemoveComment 
}: CommentManagerProps) {
  const [expandedComments, setExpandedComments] = React.useState<Set<string>>(new Set());

  const toggleCommentExpansion = (commentId: string) => {
    const newExpanded = new Set(expandedComments);
    if (newExpanded.has(commentId)) {
      newExpanded.delete(commentId);
    } else {
      newExpanded.add(commentId);
    }
    setExpandedComments(newExpanded);
  };

  const updateCommentDelay = (commentId: string, delay: number) => {
    // Ensure minimum 1 minute delay for comments
    const actualDelayInMinutes = Math.max(delay, 1);
    const delayInSeconds = actualDelayInMinutes * 60;
    
    // Calculate comment time based on post scheduled time + delay
    const postDate = new Date(postScheduledTime);
    const commentDate = new Date(postDate.getTime() + delayInSeconds * 1000);
    const commentTime = commentDate.toISOString();
    
    onUpdateComment(commentId, {
      delay: actualDelayInMinutes,
      scheduledTime: commentTime
    });
  };

  const handleCommentMediaAdd = (commentId: string, newFiles: any[]) => {
    const comment = comments.find(c => c.id === commentId);
    if (comment) {
      const updatedMediaFiles = [...(comment.mediaFiles || []), ...newFiles];
      onUpdateComment(commentId, { mediaFiles: updatedMediaFiles });
    }
  };

  const handleCommentMediaRemove = (commentId: string, fileId: string) => {
    const comment = comments.find(c => c.id === commentId);
    if (comment && comment.mediaFiles) {
      const fileToRemove = comment.mediaFiles.find(f => f.id === fileId);
      if (fileToRemove) {
        URL.revokeObjectURL(fileToRemove.url);
      }
      const updatedMediaFiles = comment.mediaFiles.filter(f => f.id !== fileId);
      onUpdateComment(commentId, { mediaFiles: updatedMediaFiles });
    }
  };
  if (comments.length === 0) {
    return (
      <div className="text-center py-12">
        <MessageSquare className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No follow-up comments yet</h3>
        <p className="text-gray-600 mb-4">
          Add comments that will be posted automatically after your main post goes live.
        </p>
        <p className="text-sm text-gray-500">
          Comments help increase engagement and keep the conversation going!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {comments.map((comment, index) => (
        <div key={comment.id} className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center space-x-2">
              <span className="bg-blue-100 text-blue-600 text-sm font-medium px-2.5 py-1 rounded">
                Comment {index + 1}
              </span>
              <div className="flex items-center text-sm text-gray-500">
                <Clock className="w-4 h-4 mr-1" />
                <span>
                  {comment.delay} min{comment.delay !== 1 ? 's' : ''} after post
                </span>
                <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded">
                  +{comment.delay}min
                </span>
              </div>
              {comment.mediaFiles && comment.mediaFiles.length > 0 && (
                <div className="flex items-center space-x-1 text-xs text-green-600 bg-green-50 px-2 py-1 rounded">
                  <Image className="w-3 h-3" />
                  <span>{comment.mediaFiles.length} file{comment.mediaFiles.length !== 1 ? 's' : ''}</span>
                </div>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => toggleCommentExpansion(comment.id)}
                className="text-gray-400 hover:text-blue-500 transition-colors"
                title="Toggle media options"
              >
                <Plus className={`w-4 h-4 transition-transform ${expandedComments.has(comment.id) ? 'rotate-45' : ''}`} />
              </button>
              <button
                onClick={() => onRemoveComment(comment.id)}
                className="text-gray-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Comment Text
              </label>
              <textarea
                value={comment.text}
                onChange={(e) => onUpdateComment(comment.id, { text: e.target.value })}
                placeholder="Enter your follow-up comment..."
                className="w-full h-20 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Post Delay (minutes after main post)
              </label>
              <div className="flex items-center space-x-4">
                <input
                  type="number"
                  value={comment.delay}
                  onChange={(e) => updateCommentDelay(comment.id, parseInt(e.target.value) || 1)}
                  min="1"
                  max="10080" // 1 week
                  className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <span className="text-sm text-gray-600">minutes after post</span>
                <div className="flex-1 text-sm text-gray-500">
                  Will post at: {new Date(comment.scheduledTime).toLocaleString()}
                </div>
              </div>
            </div>

            {/* Media Upload Section */}
            {expandedComments.has(comment.id) && (
              <div className="pt-4 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Comment Media (Images/Videos)
                </label>
                <MediaUploader
                  mediaFiles={comment.mediaFiles || []}
                  onMediaAdd={(files) => handleCommentMediaAdd(comment.id, files)}
                  onMediaRemove={(fileId) => handleCommentMediaRemove(comment.id, fileId)}
                  maxFiles={4}
                />
              </div>
            )}
          </div>

          {/* Comment Preview */}
          <div className="mt-4 bg-gray-50 rounded-lg p-3">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-medium text-xs">FB</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <span className="font-medium text-sm text-gray-900">Your Page</span>
                  <span className="text-xs text-gray-500">
                    {new Date(comment.scheduledTime).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-gray-700">
                  {comment.text || 'Your comment will appear here...'}
                </p>
                {comment.mediaFiles && comment.mediaFiles.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-2 max-w-xs">
                    {comment.mediaFiles.slice(0, 4).map((file) => (
                      <div key={file.id} className="relative">
                        {file.type === 'image' ? (
                          <img
                            src={file.url}
                            alt="Comment media"
                            className="w-full h-16 object-cover rounded border border-gray-200"
                          />
                        ) : (
                          <div className="w-full h-16 bg-gray-800 rounded flex items-center justify-center">
                            <Video className="w-4 h-4 text-white" />
                          </div>
                        )}
                        {comment.mediaFiles.length > 4 && file === comment.mediaFiles[3] && (
                          <div className="absolute inset-0 bg-black bg-opacity-50 rounded flex items-center justify-center">
                            <span className="text-white font-medium text-xs">+{comment.mediaFiles.length - 4}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}