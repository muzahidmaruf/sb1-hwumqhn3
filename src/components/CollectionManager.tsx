import React, { useState } from 'react';
import { Plus, Edit, Trash2, Calendar, Clock, Users, Play, Pause, Settings, ChevronDown, ChevronRight, X } from 'lucide-react';
import { Collection, Post, TimeSlot } from '../types';
import PostComposer from './PostComposer';
import { PostScheduler } from '../utils/scheduler';
import { timezones, getLocalTimezone } from '../utils/timezones';

interface CollectionManagerProps {
  collections: Collection[];
  onCreateCollection: (collection: Omit<Collection, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateCollection: (id: string, updates: Partial<Collection>) => void;
  onDeleteCollection: (id: string) => void;
  onAddPostToCollection: (collectionId: string, post: Post) => void;
}

const DAYS_OF_WEEK = [
  { id: 0, name: 'Sunday', short: 'Sun' },
  { id: 1, name: 'Monday', short: 'Mon' },
  { id: 2, name: 'Tuesday', short: 'Tue' },
  { id: 3, name: 'Wednesday', short: 'Wed' },
  { id: 4, name: 'Thursday', short: 'Thu' },
  { id: 5, name: 'Friday', short: 'Fri' },
  { id: 6, name: 'Saturday', short: 'Sat' }
];

const CATEGORIES = [
  'Marketing',
  'Educational',
  'Entertainment',
  'News',
  'Promotional',
  'Personal',
  'Business',
  'Other'
];

export default function CollectionManager({
  collections,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onAddPostToCollection,
  facebookUser,
  selectedFacebookPage
}: CollectionManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(new Set());
  const [showPostComposer, setShowPostComposer] = useState<string | null>(null);
  const [quickScheduleTime, setQuickScheduleTime] = useState('09:00');
  const [postingFrequency, setPostingFrequency] = useState<'everyday' | 'custom'>('everyday');
  const [postingTime, setPostingTime] = useState('14:00');
  const [selectedDays, setSelectedDays] = useState<Set<number>>(new Set([0, 1, 2, 3, 4, 5, 6])); // All days selected by default
  const [selectedDay, setSelectedDay] = useState(1); // Monday by default
  const [selectedTime, setSelectedTime] = useState('14:00');
  const [newCollection, setNewCollection] = useState({
    name: '',
    description: '',
    category: 'Marketing',
    timezone: getLocalTimezone(),
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    timeSlots: [] as TimeSlot[]
  });

  const scheduler = PostScheduler.getInstance();

  const toggleCollectionExpansion = (collectionId: string) => {
    const newExpanded = new Set(expandedCollections);
    if (newExpanded.has(collectionId)) {
      newExpanded.delete(collectionId);
    } else {
      newExpanded.add(collectionId);
    }
    setExpandedCollections(newExpanded);
  };

  const handleCreateCollection = () => {
    if (!newCollection.name.trim()) return;

    const collectionData = {
      name: newCollection.name.trim(),
      description: newCollection.description.trim(),
      category: newCollection.category,
      socialAccount: newCollection.socialAccount,
      scheduleSettings: {
        timeSlots: newCollection.timeSlots,
        timezone: newCollection.timezone,
        startDate: newCollection.startDate,
        endDate: newCollection.endDate || undefined
      },
      posts: [],
      isActive: true
    };

    onCreateCollection(collectionData);
    setNewCollection({
      name: '',
      description: '',
      category: 'Marketing',
      socialAccount: '',
      timezone: getLocalTimezone(),
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      timeSlots: []
    });
    setPostingFrequency('everyday');
    setPostingTime('14:00');
    setSelectedDays(new Set([0, 1, 2, 3, 4, 5, 6]));
    setIsCreating(false);
  };

  const addTimeSlotFromDropdown = () => {
    if (selectedDay === -1) {
      // Add to all days (Everyday)
      addEverydaySlots();
    } else {
      // Add to specific day
      const [hour, minute] = selectedTime.split(':').map(Number);
      const newSlot: TimeSlot = {
        id: `${Date.now()}-${Math.random()}`,
        dayOfWeek: selectedDay,
        hour,
        minute,
        isActive: true
      };

      setNewCollection({
        ...newCollection,
        timeSlots: [...newCollection.timeSlots, newSlot]
      });
    }
  };

  const addEverydaySlots = () => {
    const [hour, minute] = selectedTime.split(':').map(Number);
    
    // Create time slots for all 7 days of the week
    const dailySlots: TimeSlot[] = DAYS_OF_WEEK.map(day => ({
      id: `${Date.now()}-${day.id}-${Math.random()}`,
      dayOfWeek: day.id,
      hour,
      minute,
      isActive: true
    }));

    setNewCollection({
      ...newCollection,
      timeSlots: [...newCollection.timeSlots, ...dailySlots]
    });
  };

  const addTimeSlot = (collectionData = newCollection, setter = setNewCollection) => {
    const newSlot: TimeSlot = {
      id: Date.now().toString(),
      dayOfWeek: 1, // Monday
      hour: 9,
      minute: 0,
      isActive: true
    };

    if (setter === setNewCollection) {
      setter({
        ...collectionData,
        timeSlots: [...collectionData.timeSlots, newSlot]
      });
    } else {
      // For editing existing collection
      const updatedCollection = {
        ...collectionData,
        scheduleSettings: {
          ...collectionData.scheduleSettings,
          timeSlots: [...collectionData.scheduleSettings.timeSlots, newSlot]
        }
      };
      setter(updatedCollection);
    }
  };

  const updateTimeSlot = (slotId: string, updates: Partial<TimeSlot>, collectionData = newCollection, setter = setNewCollection) => {
    if (setter === setNewCollection) {
      setter({
        ...collectionData,
        timeSlots: collectionData.timeSlots.map(slot =>
          slot.id === slotId ? { ...slot, ...updates } : slot
        )
      });
    } else {
      // For editing existing collection
      const updatedCollection = {
        ...collectionData,
        scheduleSettings: {
          ...collectionData.scheduleSettings,
          timeSlots: collectionData.scheduleSettings.timeSlots.map(slot =>
            slot.id === slotId ? { ...slot, ...updates } : slot
          )
        }
      };
      setter(updatedCollection);
    }
  };

  const removeTimeSlot = (slotId: string, collectionData = newCollection, setter = setNewCollection) => {
    if (setter === setNewCollection) {
      setter({
        ...collectionData,
        timeSlots: collectionData.timeSlots.filter(slot => slot.id !== slotId)
      });
    } else {
      // For editing existing collection
      const updatedCollection = {
        ...collectionData,
        scheduleSettings: {
          ...collectionData.scheduleSettings,
          timeSlots: collectionData.scheduleSettings.timeSlots.filter(slot => slot.id !== slotId)
        }
      };
      setter(updatedCollection);
    }
  };

  const addDailyTimeSlots = (time: string, collectionData = newCollection, setter = setNewCollection) => {
    const [hour, minute] = time.split(':').map(Number);
    
    // Create time slots for all 7 days of the week
    const dailySlots: TimeSlot[] = DAYS_OF_WEEK.map(day => ({
      id: `${Date.now()}-${day.id}`,
      dayOfWeek: day.id,
      hour,
      minute,
      isActive: true
    }));

    if (setter === setNewCollection) {
      setter({
        ...collectionData,
        timeSlots: [...collectionData.timeSlots, ...dailySlots]
      });
    } else {
      // For editing existing collection
      const updatedCollection = {
        ...collectionData,
        scheduleSettings: {
          ...collectionData.scheduleSettings,
          timeSlots: [...collectionData.scheduleSettings.timeSlots, ...dailySlots]
        }
      };
      setter(updatedCollection);
    }
  };

  const clearAllTimeSlots = (collectionData = newCollection, setter = setNewCollection) => {
    if (setter === setNewCollection) {
      setter({
        ...collectionData,
        timeSlots: []
      });
    } else {
      // For editing existing collection
      const updatedCollection = {
        ...collectionData,
        scheduleSettings: {
          ...collectionData.scheduleSettings,
          timeSlots: []
        }
      };
      setter(updatedCollection);
    }
  };

  const handleEditCollection = (collection: Collection) => {
    setEditingCollection(collection);
  };

  const handleUpdateCollection = () => {
    if (!editingCollection) return;

    onUpdateCollection(editingCollection.id, {
      name: editingCollection.name,
      description: editingCollection.description,
      category: editingCollection.category,
      socialAccount: editingCollection.socialAccount,
      scheduleSettings: editingCollection.scheduleSettings,
      isActive: editingCollection.isActive
    });
    setEditingCollection(null);
  };

  const handleAddPostToCollection = (collectionId: string) => {
    setShowPostComposer(collectionId);
  };

  const handlePostSave = (post: Post) => {
    if (showPostComposer) {
      const collection = collections.find(c => c.id === showPostComposer);
      if (collection && collection.socialAccount) {
        // Get next available slot for this collection
        const nextSlot = scheduler.getNextAvailableSlot(collection, collection.posts);
        
        if (!nextSlot) {
          alert('No available time slots in this collection. Please add more time slots or check the collection schedule.');
          return;
        }
        
        const updatedPost = {
          ...post,
          scheduledTime: nextSlot.toISOString(),
          status: 'scheduled' as const,
          pageId: collection.socialAccount,
          pageName: selectedFacebookPage?.name,
          pageAccessToken: selectedFacebookPage?.access_token
        };
        onAddPostToCollection(showPostComposer, updatedPost);
      } else {
        // Even without social account, still auto-schedule
        const nextSlot = scheduler.getNextAvailableSlot(collection, collection.posts);
        
        if (!nextSlot) {
          alert('No available time slots in this collection. Please add more time slots or check the collection schedule.');
          return;
        }
        
        const updatedPost = {
          ...post,
          scheduledTime: nextSlot.toISOString(),
          status: 'scheduled' as const
        };
        onAddPostToCollection(showPostComposer, updatedPost);
      }
    }
    setShowPostComposer(null);
  };

  const getNextAvailableSlot = (collection: Collection) => {
    return scheduler.getNextAvailableSlot(collection);
  };

  const formatTimeSlot = (slot: TimeSlot) => {
    const day = DAYS_OF_WEEK.find(d => d.id === slot.dayOfWeek)?.short || 'Unknown';
    const time = `${slot.hour.toString().padStart(2, '0')}:${slot.minute.toString().padStart(2, '0')}`;
    return `${day} ${time}`;
  };

  const renderTimeSlots = (timeSlots: TimeSlot[], collectionData: any, setter: any) => {
    return (
      <div>
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Posting Time</h4>
          <p className="text-sm text-gray-500 mb-4">Choose when to post from this collection. (Select the day and time then click Add)</p>
          
          {/* Add Time Slot Controls */}
          <div className="flex items-center space-x-3 mb-4">
            <select
              value={setter === setNewCollection ? selectedDay : 1}
              onChange={(e) => setter === setNewCollection ? setSelectedDay(parseInt(e.target.value)) : null}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value={-1}>Everyday</option>
              {DAYS_OF_WEEK.map(day => (
                <option key={day.id} value={day.id}>{day.name}</option>
              ))}
            </select>
            
            <span className="text-sm text-gray-600">At</span>
            
            <input
              type="time"
              value={setter === setNewCollection ? selectedTime : '14:00'}
              onChange={(e) => setter === setNewCollection ? setSelectedTime(e.target.value) : null}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            
            <button
              onClick={() => {
                if (setter === setNewCollection) {
                  addTimeSlotFromDropdown();
                } else {
                  // For editing existing collection
                  if (selectedDay === -1) {
                    addDailyTimeSlots(selectedTime, collectionData, setter);
                  } else {
                    const [hour, minute] = selectedTime.split(':').map(Number);
                    const newSlot: TimeSlot = {
                      id: `${Date.now()}-${Math.random()}`,
                      dayOfWeek: selectedDay,
                      hour,
                      minute,
                      isActive: true
                    };
                    
                    const updatedCollection = {
                      ...collectionData,
                      scheduleSettings: {
                        ...collectionData.scheduleSettings,
                        timeSlots: [...collectionData.scheduleSettings.timeSlots, newSlot]
                      }
                    };
                    setter(updatedCollection);
                  }
                }
              }}
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm"
            >
              Add
            </button>
          </div>
          
        </div>

        {/* Days of Week Grid */}
        <div className="grid grid-cols-7 gap-2 mb-4">
          {DAYS_OF_WEEK.map(day => {
            const daySlots = timeSlots.filter(slot => slot.dayOfWeek === day.id && slot.isActive);
            return (
              <div key={day.id} className="text-center">
                <div className="text-sm font-medium text-gray-600 mb-2 uppercase">{day.short}</div>
                <div className="space-y-1 min-h-[100px] bg-gray-50 rounded-lg p-2">
                  {daySlots.map(slot => (
                    <div key={slot.id} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs flex items-center justify-between">
                      <span>{`${slot.hour.toString().padStart(2, '0')}:${slot.minute.toString().padStart(2, '0')}`}</span>
                      <button
                        onClick={() => removeTimeSlot(slot.id, collectionData, setter)}
                        className="text-blue-600 hover:text-red-600 ml-1"
                        title="Remove"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        
        {timeSlots.length === 0 && (
          <div className="text-center py-4 text-gray-500 text-sm">
            No posting times scheduled. Select a day (or Everyday) and time, then click Add.
          </div>
        )}
        
        {/* Clear All Button */}
        <div className="mt-4 text-center">
          <button
            onClick={() => clearAllTimeSlots(collectionData, setter)}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm"
          >
            Clear All
          </button>
        </div>
      </div>
    );
  };

  const toggleDay = (dayOfWeek: number) => {
    const newSelectedDays = new Set(selectedDays);
    if (newSelectedDays.has(dayOfWeek)) {
      newSelectedDays.delete(dayOfWeek);
    } else {
      newSelectedDays.add(dayOfWeek);
    }
    setSelectedDays(newSelectedDays);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Collections</h2>
            <p className="text-gray-600 mt-1">Organize and schedule your posts in collections</p>
          </div>
          
          <button
            onClick={() => setIsCreating(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Collection</span>
          </button>
        </div>
      </div>

      {/* Collections List */}
      {collections.length === 0 && !isCreating ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No collections yet</h3>
          <p className="text-gray-600 mb-4">
            Create your first collection to organize and schedule posts automatically.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
          >
            Create Collection
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {collections.map((collection) => (
            <div key={collection.id} className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => toggleCollectionExpansion(collection.id)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    {expandedCollections.has(collection.id) ? (
                      <ChevronDown className="w-5 h-5" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </button>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{collection.name}</h3>
                    <p className="text-gray-600 text-sm">{collection.description}</p>
                  </div>
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">
                    {collection.category}
                  </span>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    collection.isActive 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {collection.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleAddPostToCollection(collection.id)}
                    className="text-blue-600 hover:text-blue-700 p-2 rounded-lg hover:bg-blue-50"
                    title="Add post to collection"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleEditCollection(collection)}
                    className="text-gray-400 hover:text-blue-600 p-2 rounded-lg hover:bg-blue-50"
                    title="Edit collection"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDeleteCollection(collection.id)}
                    className="text-gray-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50"
                    title="Delete collection"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Collection Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-2xl font-bold text-gray-900">{collection.posts.length}</div>
                  <div className="text-sm text-gray-600">Posts</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-2xl font-bold text-gray-900">
                    {collection.scheduleSettings.timeSlots.filter(slot => slot.isActive).length}
                  </div>
                  <div className="text-sm text-gray-600">Active Slots</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-2xl font-bold text-gray-900">
                    {(() => {
                      const nextSlot = getNextAvailableSlot(collection);
                      return nextSlot ? new Date(nextSlot).toLocaleDateString() : 'None';
                    })()}
                  </div>
                  <div className="text-sm text-gray-600">Next Slot</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-2xl font-bold text-gray-900">{collection.scheduleSettings.timezone}</div>
                  <div className="text-sm text-gray-600">Timezone</div>
                </div>
              </div>

              {/* Expanded Content */}
              {expandedCollections.has(collection.id) && (
                <div className="space-y-6 pt-4 border-t border-gray-200">
                  {/* Schedule Display */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-3">Publishing Schedule</h4>
                    {collection.scheduleSettings.timeSlots.length > 0 ? (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {collection.scheduleSettings.timeSlots
                            .filter(slot => slot.isActive)
                            .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.hour - b.hour || a.minute - b.minute)
                            .map(slot => (
                              <div
                                key={slot.id}
                                className="bg-white rounded-lg p-3 text-center border border-blue-200"
                              >
                                <div className="text-sm font-medium text-blue-900">
                                  {DAYS_OF_WEEK.find(d => d.id === slot.dayOfWeek)?.name}
                                </div>
                                <div className="text-lg font-bold text-blue-700">
                                  {`${slot.hour.toString().padStart(2, '0')}:${slot.minute.toString().padStart(2, '0')}`}
                                </div>
                              </div>
                            ))}
                        </div>
                        {collection.scheduleSettings.timeSlots.filter(slot => slot.isActive).length === 0 && (
                          <p className="text-blue-700 text-center">No active time slots</p>
                        )}
                      </div>
                    ) : (
                      <div className="bg-gray-50 rounded-lg p-4 text-center">
                        <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                        <p className="text-gray-500">No publishing schedule set</p>
                      </div>
                    )}
                  </div>

                  {/* Posts in Collection */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-3">Posts in Collection</h4>
                    {collection.posts.length > 0 ? (
                      <div className="space-y-2">
                        {collection.posts.slice(0, 3).map((post) => (
                          <div key={post.id} className="bg-gray-50 rounded-lg p-3">
                            <p className="text-sm text-gray-900 line-clamp-2">{post.content}</p>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-xs text-gray-500">
                                {new Date(post.createdAt).toLocaleDateString()}
                              </span>
                              <span className={`text-xs px-2 py-1 rounded ${
                                post.status === 'published' 
                                  ? 'bg-green-100 text-green-800'
                                  : post.status === 'scheduled'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {post.status}
                              </span>
                            </div>
                          </div>
                        ))}
                        {collection.posts.length > 3 && (
                          <div className="text-center text-sm text-gray-500">
                            +{collection.posts.length - 3} more posts
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-gray-50 rounded-lg p-4 text-center">
                        <p className="text-gray-500 mb-2">No posts in this collection</p>
                        <button
                          onClick={() => handleAddPostToCollection(collection.id)}
                          className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                        >
                          Add your first post
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Collection Modal */}
      {isCreating && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Create New Collection</h3>
                <button
                  onClick={() => setIsCreating(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6">
                {/* Basic Info */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Collection Name
                    </label>
                    <input
                      type="text"
                      value={newCollection.name}
                      onChange={(e) => setNewCollection({ ...newCollection, name: e.target.value })}
                      placeholder="Enter collection name..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description
                    </label>
                    <textarea
                      value={newCollection.description}
                      onChange={(e) => setNewCollection({ ...newCollection, description: e.target.value })}
                      placeholder="Describe this collection..."
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Social Media Account
                      </label>
                      <select
                        value={newCollection.socialAccount}
                        onChange={(e) => setNewCollection({ ...newCollection, socialAccount: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select social media account...</option>
                        {selectedFacebookPage && (
                          <option value={selectedFacebookPage.id}>
                            Facebook - {selectedFacebookPage.name}
                          </option>
                        )}
                        {!selectedFacebookPage && (
                          <option value="" disabled>No Facebook account connected</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Category
                      </label>
                      <select
                        value={newCollection.category}
                        onChange={(e) => setNewCollection({ ...newCollection, category: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        {CATEGORIES.map(category => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Timezone
                      </label>
                      <select
                        value={newCollection.timezone}
                        onChange={(e) => setNewCollection({ ...newCollection, timezone: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        {timezones.map(tz => (
                          <option key={tz.value} value={tz.value}>{tz.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={newCollection.startDate}
                        onChange={(e) => setNewCollection({ ...newCollection, startDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        End Date (Optional)
                      </label>
                      <input
                        type="date"
                        value={newCollection.endDate}
                        onChange={(e) => setNewCollection({ ...newCollection, endDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                </div>

                {/* Time Slots */}
                {renderTimeSlots(newCollection.timeSlots, newCollection, setNewCollection)}
              </div>

              <div className="flex justify-end space-x-3 mt-6 pt-6 border-t border-gray-200">
                <button
                  onClick={() => setIsCreating(false)}
                  className="px-6 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={handleCreateCollection}
                  disabled={!newCollection.name.trim()}
                  className="px-6 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-400 text-white rounded-lg transition-colors"
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Collection Modal */}
      {editingCollection && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Edit Collection</h3>
                <button
                  onClick={() => setEditingCollection(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6">
                {/* Basic Info */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Collection Name
                    </label>
                    <input
                      type="text"
                      value={editingCollection.name}
                      onChange={(e) => setEditingCollection({ ...editingCollection, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description
                    </label>
                    <textarea
                      value={editingCollection.description}
                      onChange={(e) => setEditingCollection({ ...editingCollection, description: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Category
                      </label>
                      <select
                        value={editingCollection.category}
                        onChange={(e) => setEditingCollection({ ...editingCollection, category: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        {CATEGORIES.map(category => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Status
                      </label>
                      <select
                        value={editingCollection.isActive ? 'active' : 'inactive'}
                        onChange={(e) => setEditingCollection({ ...editingCollection, isActive: e.target.value === 'active' })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Timezone
                      </label>
                      <select
                        value={editingCollection.scheduleSettings.timezone}
                        onChange={(e) => setEditingCollection({
                          ...editingCollection,
                          scheduleSettings: { ...editingCollection.scheduleSettings, timezone: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        {timezones.map(tz => (
                          <option key={tz.value} value={tz.value}>{tz.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={editingCollection.scheduleSettings.startDate}
                        onChange={(e) => setEditingCollection({
                          ...editingCollection,
                          scheduleSettings: { ...editingCollection.scheduleSettings, startDate: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                </div>

                {/* Time Slots */}
                {renderTimeSlots(editingCollection.scheduleSettings.timeSlots, editingCollection, setEditingCollection)}
              </div>

              <div className="flex justify-end space-x-3 mt-6 pt-6 border-t border-gray-200">
                <button
                  onClick={() => setEditingCollection(null)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateCollection}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                >
                  Update Collection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Post Composer Modal */}
      {showPostComposer && (
        <PostComposer
          onSave={handlePostSave}
          onClose={() => setShowPostComposer(null)}
          collectionContext={{
            id: showPostComposer,
            name: collections.find(c => c.id === showPostComposer)?.name || '',
            nextAvailableSlot: (() => {
              const collection = collections.find(c => c.id === showPostComposer);
              if (!collection) return null;
              const nextSlot = getNextAvailableSlot(collection);
              return nextSlot ? nextSlot.toISOString() : null;
            })()
          }}
        />
      )}
    </div>
  );
}