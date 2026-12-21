const base = {
  "name": "Ambotaka",
  "slug": "ambotaka",
  "scheme": "ambotaka",
  "version": "0.1.0",
  "orientation": "portrait",
  "userInterfaceStyle": "automatic",
  "icon": "./assets/branding/ambotaka-logo.png",
  "splash": {
    "image": "./assets/branding/ambotaka-logo.png",
    "resizeMode": "contain",
    "backgroundColor": "#05070B"
  },
  "android": {
    "package": "com.ambotaka.app",
    "adaptiveIcon": {
      "foregroundImage": "./assets/branding/ambotaka-logo.png",
      "backgroundColor": "#05070B"
    },
    "permissions": [
      "ACCESS_FINE_LOCATION",
      "ACCESS_COARSE_LOCATION"
    ]
  },
  "plugins": [
    "expo-router",
    [
      "expo-location",
      {
        "locationWhenInUsePermission": "Ambotaka utilise votre position pour afficher votre position sur la carte."
      }
    ]
  ]
};

module.exports = () => ({
  expo: {
    ...base,
    owner: 'zerotrust049s-team',
    extra: {
      router: {
        origin: false,
      },
      "eas": {
        "projectId": "ebe76eb1-1496-4c9b-9e08-35e2806e3b5d"
      }
    },
  },
});
