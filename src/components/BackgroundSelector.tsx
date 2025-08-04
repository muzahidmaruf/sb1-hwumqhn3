import React from 'react';
import { Palette, CheckCircle, Facebook } from 'lucide-react';
import { BackgroundStyle } from '../types';
import { backgroundStyles, isNativeSupported } from '../utils/backgroundStyles';

interface BackgroundSelectorProps {
  selectedBackground?: BackgroundStyle;
  onBackgroundChange: (background: BackgroundStyle | undefined) => void;
  enableNativeBackgrounds?: boolean;
}

export default function BackgroundSelector({ 
  selectedBackground, 
  onBackgroundChange,
  enableNativeBackgrounds = false
}: BackgroundSelectorProps) {
  const availableStyles = enableNativeBackgrounds 
    ? backgroundStyles 
    : backgroundStyles.filter(style => !style.isNativeSupported || style.id === 'none');

  return (
    <div className="space-y-3">
      <div className="flex items-center space-x-2">
        <Palette className="w-4 h-4 text-gray-600" />
        <label className="text-sm font-medium text-gray-700">
          Background Style
        </label>
        {enableNativeBackgrounds && (
          <div className="flex items-center space-x-1 text-xs text-blue-600">
            <Facebook className="w-3 h-3" />
            <span>Native Backgrounds</span>
          </div>
        )}
      </div>
      
      {/* Native vs Standard Post Notice */}
      {enableNativeBackgrounds ? (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex items-start space-x-2">
            <Facebook className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-blue-800 text-sm font-medium">Native Facebook Backgrounds</p>
              <p className="text-blue-700 text-xs mt-1">
                These backgrounds use Facebook's native formatting system and will appear exactly as shown on Facebook.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
          <div className="flex items-start space-x-2">
            <div className="w-4 h-4 text-yellow-600 flex-shrink-0 mt-0.5">⚠️</div>
            <div>
              <p className="text-yellow-800 text-sm font-medium">Standard Post - White Background Only</p>
              <p className="text-yellow-700 text-xs mt-1">
                Standard posts only support white backgrounds. Enable native backgrounds for color support.
              </p>
            </div>
          </div>
        </div>
      )}
      
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {availableStyles.map((style) => (
          <button
            key={style.id}
            onClick={() => onBackgroundChange(style.id === 'none' ? undefined : style)}
            className={`relative h-16 rounded-lg border-2 transition-all group ${
              selectedBackground?.id === style.id || (!selectedBackground && style.id === 'none')
                ? 'border-blue-500 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-gray-300'
            }`}
            title={style.description}
          >
            <div 
              className="w-full h-full rounded-md"
              style={{ background: style.background }}
            >
              {style.id === 'none' && (
                <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                  None
                </div>
              )}
              {style.id !== 'none' && (
                <div className="w-full h-full flex items-center justify-center">
                  <span className={`text-xs font-medium ${style.textColor} opacity-75 group-hover:opacity-100 transition-opacity`}>
                    Aa
                  </span>
                </div>
              )}
            </div>
            
            {/* Native Support Indicator */}
            {isNativeSupported(style) && enableNativeBackgrounds && (
              <div className="absolute top-1 right-1 w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                <Facebook className="w-3 h-3 text-white" />
              </div>
            )}
            
            {style.id === 'none' && (
              <div className="absolute top-1 right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
                <CheckCircle className="w-3 h-3 text-white" />
              </div>
            )}
            
            {/* Selection indicator */}
            {(selectedBackground?.id === style.id || (!selectedBackground && style.id === 'none')) && (
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
                <div className="w-2 h-2 bg-white rounded-full"></div>
              </div>
            )}
            
            {/* Style name tooltip */}
            <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-75 text-white text-xs py-1 px-2 rounded-b-md opacity-0 group-hover:opacity-100 transition-opacity">
              {style.name}
            </div>
          </button>
        ))}
      </div>
      
      {enableNativeBackgrounds ? (
        <p className="text-xs text-blue-600">
          Native backgrounds use Facebook's official formatting system and appear exactly as shown.
        </p>
      ) : (
        <p className="text-xs text-gray-500">
          Enable native backgrounds to use colors that actually appear on Facebook.
        </p>
      )}
    </div>
  );
}