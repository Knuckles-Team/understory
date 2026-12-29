import { Screen, ScreenHeader, SettingsButton, StatusMessage } from '@/src/components/ui';

/**
 * The Code tab (UNDERSTORY-SURFACES-R001): the sixth tab after City.
 * The bundled editor arrives with UNDERSTORY-SURFACES-R020.1, which
 * vendors the embed from its release build; until that bundle lands this
 * tab holds the honest state and loads no remote origin.
 */
export default function CodeScreen() {
  return (
    <Screen>
      <ScreenHeader title="Code" subtitle="The bundled editor" right={<SettingsButton />} />
      <StatusMessage
        status="pending"
        label="No editor bundled yet."
        detail="The Code tab hosts the bundled editor from its release build. This build vendors no bundle, and the tab loads no remote origin."
      />
    </Screen>
  );
}
