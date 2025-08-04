// Facebook Native Background Themes
// These are Facebook's official background theme IDs that work with the text_format_preset_id parameter

export interface BackgroundStyle {
  id: string;
  name: string;
  background: string;
  textColor: string;
  description?: string;
  facebookThemeId?: string; // Facebook's official theme ID
  isNativeSupported: boolean;
}

// Facebook's native background themes with real Facebook theme IDs from the official documentation
export const backgroundStyles: BackgroundStyle[] = [
  {
    id: 'none',
    name: 'None',
    background: 'white',
    textColor: '#1f2937',
    description: 'Standard white background',
    isNativeSupported: true
  },
  {
    id: 'solid-black',
    name: 'Solid Black',
    background: '#000000',
    textColor: 'white',
    facebookThemeId: '1881421442117417',
    description: 'Solid black background',
    isNativeSupported: true
  },
  {
    id: 'solid-red',
    name: 'Solid Red',
    background: '#dc2626',
    textColor: 'white',
    facebookThemeId: '204187940028597',
    description: 'Solid red background',
    isNativeSupported: true
  },
  {
    id: 'solid-blue',
    name: 'Solid Blue',
    background: '#2563eb',
    textColor: 'white',
    facebookThemeId: '217761075370932',
    description: 'Solid blue background',
    isNativeSupported: true
  },
  {
    id: 'solid-purple',
    name: 'Solid Purple',
    background: '#7c3aed',
    textColor: 'white',
    facebookThemeId: '106018623298955',
    description: 'Solid purple background',
    isNativeSupported: true
  },
  {
    id: 'solid-teal',
    name: 'Solid Teal',
    background: '#0891b2',
    textColor: 'white',
    facebookThemeId: '301029513638534',
    description: 'Solid teal background',
    isNativeSupported: true
  },
  {
    id: 'solid-magenta',
    name: 'Solid Magenta',
    background: '#c026d3',
    textColor: 'white',
    facebookThemeId: '219266485227663',
    description: 'Solid magenta background',
    isNativeSupported: true
  },
  {
    id: 'gradient-orange-pink',
    name: 'Orange Pink Gradient',
    background: 'linear-gradient(135deg, #f97316 0%, #ec4899 100%)',
    textColor: 'white',
    facebookThemeId: '303063890126415',
    description: 'Yellow, orange and pink gradient',
    isNativeSupported: true
  },
  {
    id: 'gradient-red-blue',
    name: 'Red Blue Gradient',
    background: 'linear-gradient(135deg, #dc2626 0%, #2563eb 100%)',
    textColor: 'white',
    facebookThemeId: '249307305544279',
    description: 'Red to blue gradient',
    isNativeSupported: true
  },
  {
    id: 'gradient-purple-magenta',
    name: 'Purple Magenta Gradient',
    background: 'linear-gradient(135deg, #7c3aed 0%, #c026d3 100%)',
    textColor: 'white',
    facebookThemeId: '1777259169190672',
    description: 'Purple to magenta gradient',
    isNativeSupported: true
  },
  {
    id: 'gradient-teal-green',
    name: 'Teal Green Gradient',
    background: 'linear-gradient(135deg, #0891b2 0%, #059669 100%)',
    textColor: 'white',
    facebookThemeId: '688479024672716',
    description: 'Teal to light green gradient',
    isNativeSupported: true
  },
  {
    id: 'gradient-pink-yellow',
    name: 'Pink Yellow Gradient',
    background: 'linear-gradient(135deg, #ec4899 0%, #fbbf24 100%)',
    textColor: 'white',
    facebookThemeId: '175493843120364',
    description: 'Pink and yellow gradient',
    isNativeSupported: true
  },
  {
    id: 'tropical-plants',
    name: 'Tropical Plants',
    background: 'linear-gradient(135deg, #ec4899 0%, #10b981 100%)',
    textColor: 'white',
    facebookThemeId: '365653833956649',
    description: 'Pink tropical plants background',
    isNativeSupported: true
  },
  {
    id: 'hearts-3d',
    name: '3D Hearts',
    background: 'linear-gradient(135deg, #f472b6 0%, #ec4899 100%)',
    textColor: 'white',
    facebookThemeId: '191761991491375',
    description: '3D hearts background',
    isNativeSupported: true
  },
  {
    id: 'heart-pattern-pink',
    name: 'Pink Heart Pattern',
    background: 'linear-gradient(135deg, #fce7f3 0%, #f472b6 100%)',
    textColor: '#be185d',
    facebookThemeId: '518948401838663',
    description: 'Pink heart pattern on pink background',
    isNativeSupported: true
  },
  {
    id: 'blue-clouds',
    name: 'Blue Clouds',
    background: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
    textColor: 'white',
    facebookThemeId: '143093446467972',
    description: 'Blue clouds on dark blue background',
    isNativeSupported: true
  }
];

// Facebook-style background colors for post composer (simplified version for main UI)
export const facebookBackgroundStyles = [
  { 
    id: 'white', 
    name: 'White', 
    background: '#ffffff', 
    textColor: '#333333', 
    facebookThemeId: null,
    isNativeSupported: true
  },
  { 
    id: 'solid-black', 
    name: 'Solid Black', 
    background: '#000000', 
    textColor: 'white', 
    facebookThemeId: '1881421442117417',
    isNativeSupported: true
  },
  { 
    id: 'solid-red', 
    name: 'Solid Red', 
    background: '#dc2626', 
    textColor: 'white', 
    facebookThemeId: '204187940028597',
    isNativeSupported: true
  },
  { 
    id: 'solid-blue', 
    name: 'Solid Blue', 
    background: '#2563eb', 
    textColor: 'white', 
    facebookThemeId: '217761075370932',
    isNativeSupported: true
  },
  { 
    id: 'solid-purple', 
    name: 'Solid Purple', 
    background: '#7c3aed', 
    textColor: 'white', 
    facebookThemeId: '106018623298955',
    isNativeSupported: true
  },
  { 
    id: 'solid-teal', 
    name: 'Solid Teal', 
    background: '#0891b2', 
    textColor: 'white', 
    facebookThemeId: '301029513638534',
    isNativeSupported: true
  },
  { 
    id: 'gradient-orange-pink', 
    name: 'Orange Pink Gradient', 
    background: 'linear-gradient(135deg, #f97316 0%, #ec4899 100%)', 
    textColor: 'white', 
    facebookThemeId: '303063890126415',
    isNativeSupported: true
  },
  { 
    id: 'gradient-red-blue', 
    name: 'Red Blue Gradient', 
    background: 'linear-gradient(135deg, #dc2626 0%, #2563eb 100%)', 
    textColor: 'white', 
    facebookThemeId: '249307305544279',
    isNativeSupported: true
  },
  { 
    id: 'tropical-plants', 
    name: 'Tropical Plants', 
    background: 'linear-gradient(135deg, #ec4899 0%, #10b981 100%)', 
    textColor: 'white', 
    facebookThemeId: '365653833956649',
    isNativeSupported: true
  },
  { 
    id: 'hearts-3d', 
    name: '3D Hearts', 
    background: 'linear-gradient(135deg, #f472b6 0%, #ec4899 100%)', 
    textColor: 'white', 
    facebookThemeId: '191761991491375',
    isNativeSupported: true
  }
];

// Get Facebook theme ID for posting
export const getFacebookThemeId = (backgroundStyle?: BackgroundStyle): string | undefined => {
  return backgroundStyle?.facebookThemeId;
};

// Check if background style is natively supported by Facebook
export const isNativeSupported = (backgroundStyle?: BackgroundStyle): boolean => {
  return backgroundStyle?.isNativeSupported ?? false;
};

// Legacy function for compatibility
export const getFacebookAssetId = (backgroundStyle?: BackgroundStyle): string | undefined => {
  return getFacebookThemeId(backgroundStyle);
};