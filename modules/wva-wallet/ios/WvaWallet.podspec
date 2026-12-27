Pod::Spec.new do |s|
  s.name = 'WvaWallet'
  s.version = '1.0.0'
  s.summary = 'WVA membership pass presentation'
  s.description = 'Presents Apple Wallet membership cards securely in the WVA app.'
  s.license = { :type => 'MIT' }
  s.author = 'WVA'
  s.homepage = 'https://www.wartimevessels.org'
  s.platforms = { :ios => '15.1' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PassKit'
  s.source_files = '**/*.swift'
end
