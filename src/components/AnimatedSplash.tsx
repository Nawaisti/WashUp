// ============================================================================
// WashUp - AnimatedSplash Component
// Animasi motion-logo 3 tahap (~2.2 detik, React Native Animated API, native driver):
//   1. Tetesan Pembuka & Riak (0.0s – 0.6s)
//   2. Reveal Tulisan "WashUp" elastis dari kiri ke kanan (0.5s – 1.3s)
//   3. Tetesan Air Penutup jatuh di akhir kata (squash & stretch + riak) (1.2s – 1.9s)
//      lalu tahan pose akhir & fade-out menuju Login / Beranda.
// ============================================================================

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Easing,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/theme';
import { IconSymbol } from './IconSymbol';

interface AnimatedSplashProps {
  isAuthLoading: boolean;
  onFinish: () => void;
}

export const AnimatedSplash: React.FC<AnimatedSplashProps> = ({
  isAuthLoading,
  onFinish,
}) => {
  const [introFinished, setIntroFinished] = useState<boolean>(false);
  const hasTriggeredFinishRef = useRef<boolean>(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Fade-out layar keseluruhan di akhir animasi
  const screenOpacity = useRef(new Animated.Value(1)).current;

  // --------------------------------------------------------------------------
  // Tahap 1 (0.0s – 0.6s): Tetesan Pembuka & Riak Lingkaran Tipis
  // --------------------------------------------------------------------------
  const introDropOpacity = useRef(new Animated.Value(0)).current;
  const introDropTranslateY = useRef(new Animated.Value(-110)).current;
  const introDropScale = useRef(new Animated.Value(0.55)).current;
  const introDropScaleX = useRef(new Animated.Value(0.88)).current;
  const introDropScaleY = useRef(new Animated.Value(1.16)).current;

  const introRipple1Scale = useRef(new Animated.Value(0.2)).current;
  const introRipple1Opacity = useRef(new Animated.Value(0)).current;
  const introRipple2Scale = useRef(new Animated.Value(0.2)).current;
  const introRipple2Opacity = useRef(new Animated.Value(0)).current;

  // --------------------------------------------------------------------------
  // Tahap 2 (0.5s – 1.3s): Reveal Tulisan "Wash" lalu "Up" dari Kiri ke Kanan
  // --------------------------------------------------------------------------
  const washOpacity = useRef(new Animated.Value(0)).current;
  const washTranslateX = useRef(new Animated.Value(-28)).current;
  const washScale = useRef(new Animated.Value(0.9)).current;

  const upOpacity = useRef(new Animated.Value(0)).current;
  const upTranslateX = useRef(new Animated.Value(-22)).current;
  const upScale = useRef(new Animated.Value(0.88)).current;

  // --------------------------------------------------------------------------
  // Tahap 3 (1.2s – 1.9s): Tetesan Air Penutup (Squash & Stretch + Riak Kecil)
  // --------------------------------------------------------------------------
  const endDropOpacity = useRef(new Animated.Value(0)).current;
  const endDropTranslateY = useRef(new Animated.Value(-76)).current;
  const endDropScaleX = useRef(new Animated.Value(0.78)).current;
  const endDropScaleY = useRef(new Animated.Value(1.24)).current;

  const endRippleScale = useRef(new Animated.Value(0.25)).current;
  const endRippleOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // === TAHAP 1: Tetesan jatuh dari atas dengan spring -> riak tipis meluas & memudar ===
    const stage1IntroDrop = Animated.sequence([
      Animated.parallel([
        Animated.timing(introDropOpacity, {
          toValue: 1,
          duration: 150,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(introDropTranslateY, {
          toValue: 0,
          friction: 5.5,
          tension: 78,
          useNativeDriver: true,
        }),
        Animated.spring(introDropScale, {
          toValue: 1,
          friction: 5.5,
          tension: 78,
          useNativeDriver: true,
        }),
      ]),
    ]);

    const stage1ImpactAndRipple = Animated.sequence([
      Animated.delay(220),
      Animated.parallel([
        // Pantulan elastis kecil saat menyentuh titik pusat
        Animated.sequence([
          Animated.parallel([
            Animated.timing(introDropScaleX, {
              toValue: 1.24,
              duration: 90,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(introDropScaleY, {
              toValue: 0.78,
              duration: 90,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.spring(introDropScaleX, {
              toValue: 1,
              friction: 5,
              tension: 120,
              useNativeDriver: true,
            }),
            Animated.spring(introDropScaleY, {
              toValue: 1,
              friction: 5,
              tension: 120,
              useNativeDriver: true,
            }),
          ]),
        ]),
        // Riak lingkaran tipis 1 meluas & memudar
        Animated.sequence([
          Animated.timing(introRipple1Opacity, {
            toValue: 0.72,
            duration: 60,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(introRipple1Scale, {
              toValue: 2.9,
              duration: 540,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(introRipple1Opacity, {
              toValue: 0,
              duration: 540,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]),
        // Riak lingkaran tipis 2 sedikit menyusul
        Animated.sequence([
          Animated.delay(90),
          Animated.timing(introRipple2Opacity, {
            toValue: 0.5,
            duration: 60,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(introRipple2Scale, {
              toValue: 2.15,
              duration: 480,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(introRipple2Opacity, {
              toValue: 0,
              duration: 480,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]),
        // Tetesan pembuka surut halus saat tulisan mulai terungkap
        Animated.sequence([
          Animated.delay(260),
          Animated.parallel([
            Animated.timing(introDropOpacity, {
              toValue: 0,
              duration: 210,
              easing: Easing.in(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(introDropScale, {
              toValue: 0.45,
              duration: 210,
              easing: Easing.in(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
    ]);

    // === TAHAP 2 (0.5s – 1.3s): Reveal "Wash" lalu "Up" (slide-in + fade-in + overshoot elastis) ===
    const stage2Wordmark = Animated.sequence([
      Animated.delay(500),
      Animated.parallel([
        // Bagian 1: "Wash"
        Animated.parallel([
          Animated.timing(washOpacity, {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.spring(washTranslateX, {
            toValue: 0,
            friction: 5.8,
            tension: 82,
            useNativeDriver: true,
          }),
          Animated.spring(washScale, {
            toValue: 1,
            friction: 6.0,
            tension: 88,
            useNativeDriver: true,
          }),
        ]),
        // Bagian 2: "Up" menyusul 220ms kemudian dengan pantulan elastis
        Animated.sequence([
          Animated.delay(220),
          Animated.parallel([
            Animated.timing(upOpacity, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.spring(upTranslateX, {
              toValue: 0,
              friction: 5.4,
              tension: 86,
              useNativeDriver: true,
            }),
            Animated.spring(upScale, {
              toValue: 1,
              friction: 5.4,
              tension: 86,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
    ]);

    // === TAHAP 3 (1.2s – 1.9s + pose hold ~2.2s): Tetesan Air Penutup + Squash & Stretch + Riak ===
    const stage3ClosingDroplet = Animated.sequence([
      Animated.delay(1200),
      // Jatuh cepat secara natural ke posisi titik akhir
      Animated.parallel([
        Animated.timing(endDropOpacity, {
          toValue: 1,
          duration: 130,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(endDropTranslateY, {
          toValue: 0,
          duration: 240,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      // Mendarat: squash & stretch elastis + riak air kecil tepat di bawah tetesan
      Animated.parallel([
        Animated.sequence([
          // Squash saat menyentuh baseline
          Animated.parallel([
            Animated.timing(endDropScaleX, {
              toValue: 1.32,
              duration: 85,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(endDropScaleY, {
              toValue: 0.68,
              duration: 85,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(endDropTranslateY, {
              toValue: 2,
              duration: 85,
              useNativeDriver: true,
            }),
          ]),
          // Stretch memantul naik tipis
          Animated.parallel([
            Animated.timing(endDropScaleX, {
              toValue: 0.86,
              duration: 120,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(endDropScaleY, {
              toValue: 1.16,
              duration: 120,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(endDropTranslateY, {
              toValue: -9,
              duration: 120,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
          // Kembali mantap ke bentuk normal secara elastis
          Animated.parallel([
            Animated.spring(endDropScaleX, {
              toValue: 1,
              friction: 4.8,
              tension: 120,
              useNativeDriver: true,
            }),
            Animated.spring(endDropScaleY, {
              toValue: 1,
              friction: 4.8,
              tension: 120,
              useNativeDriver: true,
            }),
            Animated.spring(endDropTranslateY, {
              toValue: 0,
              friction: 5.2,
              tension: 115,
              useNativeDriver: true,
            }),
          ]),
        ]),
        // Riak air kecil di bawah titik tetesan penutup
        Animated.sequence([
          Animated.timing(endRippleOpacity, {
            toValue: 0.78,
            duration: 55,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(endRippleScale, {
              toValue: 2.2,
              duration: 460,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(endRippleOpacity, {
              toValue: 0,
              duration: 460,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
      // Tahan pose akhir sejenak hingga total durasi ~2.2 detik
      Animated.delay(300),
    ]);

    const masterChoreography = Animated.parallel([
      stage1IntroDrop,
      stage1ImpactAndRipple,
      stage2Wordmark,
      stage3ClosingDroplet,
    ]);

    masterChoreography.start(({ finished }) => {
      if (finished) {
        setIntroFinished(true);
      }
    });

    return () => {
      masterChoreography.stop();
    };
  }, [
    endDropOpacity,
    endDropScaleX,
    endDropScaleY,
    endDropTranslateY,
    endRippleOpacity,
    endRippleScale,
    introDropOpacity,
    introDropScale,
    introDropScaleX,
    introDropScaleY,
    introDropTranslateY,
    introRipple1Opacity,
    introRipple1Scale,
    introRipple2Opacity,
    introRipple2Scale,
    upOpacity,
    upScale,
    upTranslateX,
    washOpacity,
    washScale,
    washTranslateX,
  ]);

  // Sinkronisasi dengan AuthContext.isLoading: fade-out halus menuju Login / Beranda
  useEffect(() => {
    if (!introFinished || isAuthLoading || hasTriggeredFinishRef.current) return;
    hasTriggeredFinishRef.current = true;

    const exitAnimation = Animated.timing(screenOpacity, {
      toValue: 0,
      duration: 260,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    });

    exitAnimation.start(() => {
      onFinishRef.current();
    });

    return () => {
      exitAnimation.stop();
    };
  }, [introFinished, isAuthLoading, screenOpacity]);

  return (
    <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
      <StatusBar style="dark" />

      <View style={styles.stageCenter}>
        {/* Layer Tahap 1: Tetesan Pembuka & Riak Tipis di Titik Pusat */}
        <View style={styles.introLayer} pointerEvents="none">
          <Animated.View
            style={[
              styles.introRippleOuter,
              {
                opacity: introRipple1Opacity,
                transform: [{ scale: introRipple1Scale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.introRippleInner,
              {
                opacity: introRipple2Opacity,
                transform: [{ scale: introRipple2Scale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.introDropBadge,
              {
                opacity: introDropOpacity,
                transform: [
                  { translateY: introDropTranslateY },
                  { scale: introDropScale },
                  { scaleX: introDropScaleX },
                  { scaleY: introDropScaleY },
                ],
              },
            ]}
          >
            <IconSymbol name="water" size={30} color={COLORS.primary} />
          </Animated.View>
        </View>

        {/* Layer Tahap 2 & 3: Wordmark "WashUp" + Tetesan Air Penutup sebagai Titik Akhir */}
        <View style={styles.wordmarkRow}>
          <Animated.Text
            style={[
              styles.wordmarkWash,
              {
                opacity: washOpacity,
                transform: [
                  { translateX: washTranslateX },
                  { scale: washScale },
                ],
              },
            ]}
          >
            Wash
          </Animated.Text>

          <Animated.Text
            style={[
              styles.wordmarkUp,
              {
                opacity: upOpacity,
                transform: [
                  { translateX: upTranslateX },
                  { scale: upScale },
                ],
              },
            ]}
          >
            Up
          </Animated.Text>

          {/* Posisi titik akhir "." yang digantikan tetesan air WashUp + riak kecil di bawahnya */}
          <View style={styles.endDropSlot}>
            <View style={styles.endRippleAnchor} pointerEvents="none">
              <Animated.View
                style={[
                  styles.endRippleRing,
                  {
                    opacity: endRippleOpacity,
                    transform: [{ scale: endRippleScale }],
                  },
                ]}
              />
            </View>

            <Animated.View
              style={[
                styles.endDropIconWrapper,
                {
                  opacity: endDropOpacity,
                  transform: [
                    { translateY: endDropTranslateY },
                    { scaleX: endDropScaleX },
                    { scaleY: endDropScaleY },
                  ],
                },
              ]}
            >
              <IconSymbol name="water" size={20} color="#0EA5E9" />
            </Animated.View>
          </View>
        </View>
      </View>

      {/* Indikator minimalis hanya muncul jika sesi AuthContext masih memuat setelah animasi selesai */}
      {isAuthLoading && introFinished && (
        <View style={styles.sessionSpinner}>
          <ActivityIndicator size="small" color={COLORS.primary} />
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  stageCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
    minWidth: 260,
  },
  introLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introRippleOuter: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    borderColor: '#7DD3FC',
    backgroundColor: 'rgba(186, 230, 253, 0.16)',
  },
  introRippleInner: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.25,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(224, 242, 254, 0.25)',
  },
  introDropBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  wordmarkWash: {
    fontSize: 42,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: -1.1,
    lineHeight: 48,
  },
  wordmarkUp: {
    fontSize: 42,
    fontWeight: '800',
    color: '#0EA5E9',
    letterSpacing: -1.1,
    lineHeight: 48,
  },
  endDropSlot: {
    width: 24,
    height: 28,
    marginLeft: 2,
    marginBottom: 6,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  endRippleAnchor: {
    position: 'absolute',
    bottom: -2,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ scaleY: 0.42 }],
  },
  endRippleRing: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(186, 230, 253, 0.28)',
  },
  endDropIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionSpinner: {
    position: 'absolute',
    bottom: 48,
  },
});
