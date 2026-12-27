const { withPodfile } = require('expo/config-plugins');

// Xcode 27 rejects legacy deployment targets, including resource-only bundles.
// Apply the app minimum after React Native configures its pods.
module.exports = config => withPodfile(config, settings => {
  const podfile = settings.modResults;
  if (podfile.contents.includes('# WVA pod minimum')) return settings;
  const anchor = /react_native_post_install\([\s\S]*?\n +\)/;
  if (!anchor.test(podfile.contents)) throw new Error('Missing React Native post-install hook');
  podfile.contents = podfile.contents.replace(anchor, match => match + `
    # WVA pod minimum
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        version = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if version && Gem::Version.correct?(version) && Gem::Version.new(version) < Gem::Version.new('15.1')
          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
      end
    end`);
  return settings;
});
