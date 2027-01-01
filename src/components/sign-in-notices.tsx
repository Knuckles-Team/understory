import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { cutNotice } from '@/src/lib/format';
import { readSecurityNotice } from '@/src/lib/arbora/ops';
import { Card } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/**
 * The served sentence of the sign-in (UNDERSTORY-SURFACES-R042): the
 * `security_notice` of the session (ARBORA-IDENTITY-R036), shown as served,
 * plain text. It cannot be closed and ends when the server stops sending it.
 * A refused read shows no notice.
 */
export function SignInNotices() {
  const styles = useStyles(makeStyles);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const notice = await readSecurityNotice();
        if (alive) setSecurityNotice(notice);
      } catch {
        // No notice to show.
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!securityNotice) return null;

  return (
    <View style={styles.wrap}>
      <Card>
        <Text style={styles.text}>{cutNotice(securityNotice)}</Text>
      </Card>
    </View>
  );
}

function makeStyles(t: Theme) {
  return {
    wrap: { paddingTop: t.space[1] },
    text: { ...t.type('ui'), color: t.color.cardForeground },
  };
}
