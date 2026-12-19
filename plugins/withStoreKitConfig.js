// Local testing only: puts storekit/Baddies.storekit into the generated iOS project and points the
// Xcode scheme at it, so running from Xcode on the Simulator loads test plans (with the 7-day trial)
// without App Store Connect. Real builds from the App Store / TestFlight ignore it.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const FILE = 'Baddies.storekit';

module.exports = function withStoreKitConfig(config) {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const { projectRoot, platformProjectRoot, projectName } = cfg.modRequest;
      fs.copyFileSync(path.join(projectRoot, 'storekit', FILE), path.join(platformProjectRoot, FILE));

      const scheme = path.join(platformProjectRoot, `${projectName}.xcodeproj`, 'xcshareddata', 'xcschemes', `${projectName}.xcscheme`);
      if (!fs.existsSync(scheme)) {
        console.warn(`[withStoreKitConfig] No scheme at ${scheme}; add ${FILE} in Xcode: Edit Scheme > Run > Options.`);
        return cfg;
      }
      let xml = fs.readFileSync(scheme, 'utf8');
      // The path is relative to the folder holding the .xcodeproj.
      const ref = `      <StoreKitConfigurationFileReference\n         identifier = "../${FILE}">\n      </StoreKitConfigurationFileReference>\n`;
      if (!xml.includes('StoreKitConfigurationFileReference')) {
        xml = xml.replace(/(<LaunchAction[\s\S]*?)(\s*<\/LaunchAction>)/, (_, body, end) => `${body}\n${ref.trimEnd()}${end}`);
        fs.writeFileSync(scheme, xml);
      }
      return cfg;
    },
  ]);
};
