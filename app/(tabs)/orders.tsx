// ============================================================================
// WashUp - Halaman Buat Pesanan / Layanan (Screen 2)
// (Modul 1: TextInput, Pressable, useState, Function Estimasi, Condition, Inline Styling)
// (Modul 2: router.canGoBack, router.back, router.replace dengan params orderId)
// (Modul 4: Supabase PostgreSQL INSERT ke tabel laundry_orders dengan user_id RLS)
// ============================================================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, SHADOWS, RADIUS } from '../../src/constants/theme';
import { SERVICES_DATA } from '../../src/constants/dummyData';
import { Service } from '../../src/types/laundry';
import { formatRupiah, calculateEstimatedPrice } from '../../src/utils/helpers';
import { IconSymbol } from '../../src/components/IconSymbol';
import { CustomButton } from '../../src/components/CustomButton';
import { CameraCaptureModal } from '../../src/components/CameraCaptureModal';
import {
  buildOrderAddressWithCoords,
  requestAndFetchCurrentLocation,
  WASHUP_OUTLET_LOCATION,
  type PickupLocationResult,
} from '../../src/services/locationService';
import {
  formatDistanceLabel,
  openDeviceSettings,
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '../../src/utils/deviceAccess';
import { useAuth } from '../../src/context/AuthContext';
import { useOrders } from '../../src/context/OrdersContext';

export default function CreateOrderScreen() {
  const router = useRouter();
  const { serviceId } = useLocalSearchParams<{ serviceId?: string }>();
  const { userDisplayName } = useAuth();
  const { createOrder, isMutating } = useOrders();

  // State Form Input (Modul 1: Variables & Local State)
  const [customerName, setCustomerName] = useState<string>(userDisplayName || '');
  const [selectedService, setSelectedService] = useState<Service>(SERVICES_DATA[1]); // Default: Cuci + Setrika
  const [weight, setWeight] = useState<string>('3');
  const [notes, setNotes] = useState<string>('');
  const [pickupOption, setPickupOption] = useState<'antar' | 'jemput'>('antar');

  // Modul 5 (expo-location): Alamat & titik koordinat GPS penjemputan
  const [pickupAddress, setPickupAddress] = useState<string>('');
  const [pickupLocation, setPickupLocation] = useState<PickupLocationResult | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [locationDeniedPermanent, setLocationDeniedPermanent] = useState<boolean>(false);

  // Modul 5 (expo-camera): Foto kondisi pakaian / nota serah terima
  const [laundryPhotoUri, setLaundryPhotoUri] = useState<string | null>(null);
  const [isCameraModalVisible, setIsCameraModalVisible] = useState<boolean>(false);

  const [isSuccessModalVisible, setIsSuccessModalVisible] = useState<boolean>(false);
  const [submittedOrderId, setSubmittedOrderId] = useState<string>('');
  const [submittedSummary, setSubmittedSummary] = useState<{
    serviceName: string;
    amount: number;
    unit: string;
    price: number;
  } | null>(null);
  const [syncedToCloud, setSyncedToCloud] = useState<boolean>(false);
  const [cloudNoticeError, setCloudNoticeError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState<boolean>(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Sinkronkan layanan terpilih jika user datang dari klik ServiceCard di Beranda
  useEffect(() => {
    if (!serviceId) return;
    const matched = SERVICES_DATA.find((s) => s.id === serviceId);
    if (matched) {
      setSelectedService(matched);
    }
  }, [serviceId]);

  // Sinkronkan nama pelanggan default dengan user yang sedang login (Modul 4)
  useEffect(() => {
    if (userDisplayName) {
      setCustomerName(userDisplayName);
    }
  }, [userDisplayName]);

  // Perhitungan Estimasi Harga secara Dinamis (Modul 1: Custom Function)
  const numericWeight = parseFloat(weight.replace(',', '.')) || 0;
  const estimatedPrice = calculateEstimatedPrice(selectedService.price, numericWeight);

  // Modul 5 (expo-location): Ambil koordinat GPS & reverse geocoding alamat penjemputan
  const handleDetectGpsLocation = async () => {
    if (isLocating) return;
    await triggerLightHaptic();
    setIsLocating(true);
    setLocationNotice(null);
    setLocationDeniedPermanent(false);

    const outcome = await requestAndFetchCurrentLocation();
    setIsLocating(false);

    if (outcome.status === 'granted') {
      await triggerSuccessHaptic();
      setPickupLocation(outcome.data);
      setPickupAddress(outcome.data.formattedAddress);
      setLocationNotice(null);
      setLocationDeniedPermanent(false);
    } else if (outcome.status === 'denied') {
      await triggerWarningHaptic();
      setLocationNotice(outcome.message);
      setLocationDeniedPermanent(!outcome.canAskAgain);
    } else {
      await triggerWarningHaptic();
      setLocationNotice(outcome.message);
      setLocationDeniedPermanent(false);
    }
  };

  // Handler saat form disubmit (Modul 1, Modul 4 Supabase INSERT, & Modul 5 GPS/Kamera/Haptics)
  const handleSubmitOrder = async () => {
    if (isMutating || isRedirecting) return;

    const cleanCustomerName = customerName.trim();
    if (!cleanCustomerName) {
      await triggerWarningHaptic();
      Alert.alert('Perhatian', 'Silakan masukkan nama pelanggan.');
      return;
    }
    if (numericWeight <= 0) {
      await triggerWarningHaptic();
      Alert.alert('Perhatian', 'Silakan masukkan berat atau jumlah laundry yang valid.');
      return;
    }

    const basePickupAddress =
      pickupOption === 'antar'
        ? pickupAddress.trim() || 'Layanan Kurir Antar-Jemput ke Alamat Pelanggan'
        : `Antar Mandiri ke ${WASHUP_OUTLET_LOCATION.name}`;

    const addressText =
      pickupOption === 'antar'
        ? buildOrderAddressWithCoords(basePickupAddress, pickupLocation)
        : basePickupAddress;

    const result = await createOrder({
      customerName: cleanCustomerName,
      service: selectedService.name,
      amount: numericWeight,
      unit: selectedService.unit,
      price: estimatedPrice,
      notes: notes.trim() || undefined,
      address: addressText,
      paymentMethod: 'WashPay',
      pickupLatitude: pickupOption === 'antar' ? pickupLocation?.latitude : undefined,
      pickupLongitude: pickupOption === 'antar' ? pickupLocation?.longitude : undefined,
      photoUri: laundryPhotoUri ?? undefined,
    });

    if (result.syncedToCloud) {
      await triggerSuccessHaptic();
    } else {
      await triggerWarningHaptic();
    }

    setSubmittedOrderId(result.order.id);
    setSubmittedSummary({
      serviceName: selectedService.name,
      amount: numericWeight,
      unit: selectedService.unit,
      price: estimatedPrice,
    });
    setSyncedToCloud(result.syncedToCloud);
    setCloudNoticeError(result.error ?? null);
    setIsSuccessModalVisible(true);
    setIsRedirecting(true);

    // Bersihkan form lalu arahkan otomatis ke halaman Status agar pesanan baru langsung terlihat
    setWeight('3');
    setNotes('');
    setLaundryPhotoUri(null);

    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
    }

    redirectTimerRef.current = setTimeout(() => {
      setIsRedirecting(false);
      setIsSuccessModalVisible(false);
      router.replace({
        pathname: '/(tabs)/status',
        params: {
          orderId: result.order.id,
          newlyCreated: '1',
          synced: result.syncedToCloud ? '1' : '0',
        },
      });
    }, 1800);
  };

  const handleResetForm = () => {
    triggerLightHaptic();
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    setIsRedirecting(false);
    setIsSuccessModalVisible(false);
    setSubmittedSummary(null);
    setWeight('3');
    setNotes('');
    setLaundryPhotoUri(null);
    setCloudNoticeError(null);
  };

  // Navigasi kembali dengan pemeriksaan riwayat (Modul 2: router.canGoBack, router.back, router.replace)
  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Halaman dengan Navigasi Kembali & Pintasan Status */}
          <View style={styles.screenHeader}>
            <View style={styles.headerTopRow}>
              <Pressable
                onPress={handleGoBack}
                style={({ pressed }) => [
                  styles.headerNavBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                accessibilityLabel="Kembali ke halaman sebelumnya"
              >
                <IconSymbol name="chevron-back" size={18} color={COLORS.primaryDark} />
                <Text style={styles.headerNavBtnText}>Kembali</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/(tabs)/status')}
                style={({ pressed }) => [
                  styles.headerQuickLink,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <IconSymbol name="sync-circle-outline" size={16} color={COLORS.primary} />
                <Text style={styles.headerQuickLinkText}>Lacak Status</Text>
              </Pressable>
            </View>

            <Text style={styles.headerTitle}>Buat Pesanan</Text>
            <Text style={styles.headerSubtitle}>
              Isi formulir untuk memesan layanan laundry WashUp (Tersinkronisasi ke Cloud)
            </Text>
          </View>

          {/* Modal / Banner Konfirmasi Sukses jika Pesanan Terbuat */}
          {isSuccessModalVisible && (
            <View style={[styles.successBanner, SHADOWS.card]}>
              <View style={styles.successIconWrapper}>
                <IconSymbol name="checkmark-circle" size={28} color={COLORS.statusSuccess} />
              </View>
              <View style={styles.successTextContainer}>
                <Text style={styles.successTitle}>Pesanan Berhasil Dibuat!</Text>
                <Text style={styles.successDesc}>
                  ID Pesanan: <Text style={styles.boldOrderId}>{submittedOrderId}</Text>
                </Text>
                <Text style={styles.successDetailText}>
                  Layanan {submittedSummary?.serviceName ?? selectedService.name} (
                  {submittedSummary?.amount ?? numericWeight}{' '}
                  {submittedSummary?.unit ?? selectedService.unit}) •{' '}
                  {formatRupiah(submittedSummary?.price ?? estimatedPrice)}
                </Text>
                <Text style={styles.cloudSyncBadgeText}>
                  {syncedToCloud
                    ? 'Tersimpan di Supabase PostgreSQL Cloud (Dilindungi RLS)'
                    : cloudNoticeError
                    ? `Disimpan secara lokal (Catatan Cloud: ${cloudNoticeError})`
                    : 'Disimpan secara lokal di perangkat'}
                </Text>
              </View>

              <View style={styles.successActionRow}>
                <Pressable
                  onPress={() => {
                    if (redirectTimerRef.current) {
                      clearTimeout(redirectTimerRef.current);
                      redirectTimerRef.current = null;
                    }
                    setIsRedirecting(false);
                    setIsSuccessModalVisible(false);
                    // Modul 2: router.replace dengan parameter orderId menuju status
                    router.replace({
                      pathname: '/(tabs)/status',
                      params: { orderId: submittedOrderId },
                    });
                  }}
                  style={[styles.successActionBtn, { backgroundColor: COLORS.primary }]}
                >
                  <Text style={styles.successActionBtnText}>Cek Status</Text>
                </Pressable>
                <Pressable
                  onPress={handleResetForm}
                  style={[styles.successActionBtn, { backgroundColor: COLORS.surfaceSubtle }]}
                >
                  <Text style={[styles.successActionBtnText, { color: COLORS.textPrimary }]}>
                    Pesan Lagi
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* ============================================================== */}
          {/* FORM SECTION 1: NAMA PELANGGAN (TextInput)                     */}
          {/* ============================================================== */}
          <View style={styles.formGroup}>
            <View style={styles.labelRow}>
              <IconSymbol name="person-outline" size={16} color={COLORS.primary} />
              <Text style={styles.inputLabel}>Nama Pelanggan</Text>
            </View>
            <TextInput
              style={styles.textInput}
              placeholder="Masukkan nama lengkap"
              placeholderTextColor={COLORS.textMuted}
              value={customerName}
              onChangeText={setCustomerName}
            />
          </View>

          {/* ============================================================== */}
          {/* FORM SECTION 2: JENIS LAYANAN (Array of Objects + .map)        */}
          {/* ============================================================== */}
          <View style={styles.formGroup}>
            <View style={styles.labelRow}>
              <IconSymbol name="pricetags-outline" size={16} color={COLORS.primary} />
              <Text style={styles.inputLabel}>Jenis Layanan</Text>
            </View>
            <Text style={styles.helperText}>Pilih salah satu paket laundry</Text>

            <View style={styles.servicesChipContainer}>
              {SERVICES_DATA.map((srv) => {
                const isSelected = selectedService.id === srv.id;
                return (
                  <Pressable
                    key={srv.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSelectedService(srv);
                    }}
                    style={({ pressed }) => [
                      styles.serviceOptionCard,
                      // INLINE STYLING: Border dan Background berubah berdasarkan status terpilih
                      {
                        borderColor: isSelected ? COLORS.primary : COLORS.border,
                        backgroundColor: isSelected ? COLORS.primarySoft : COLORS.surface,
                        opacity: pressed ? 0.9 : 1,
                      },
                    ]}
                  >
                    <View style={styles.serviceOptionHeader}>
                      <View
                        style={[
                          styles.serviceOptionIcon,
                          {
                            backgroundColor: isSelected ? COLORS.primary : COLORS.primaryLight,
                          },
                        ]}
                      >
                        <IconSymbol
                          name={srv.icon}
                          size={18}
                          color={isSelected ? '#FFFFFF' : COLORS.primary}
                        />
                      </View>
                      <View
                        style={[
                          styles.radioCircle,
                          {
                            borderColor: isSelected ? COLORS.primary : COLORS.textMuted,
                          },
                        ]}
                      >
                        {isSelected && <View style={styles.radioDot} />}
                      </View>
                    </View>

                    <Text style={styles.serviceOptionName}>{srv.name}</Text>
                    <Text style={styles.serviceOptionPrice}>
                      {formatRupiah(srv.price)} / {srv.unit}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* ============================================================== */}
          {/* FORM SECTION 3: BERAT LAUNDRY (TextInput)                      */}
          {/* ============================================================== */}
          <View style={styles.formGroup}>
            <View style={styles.labelRow}>
              <IconSymbol name="scale-outline" size={16} color={COLORS.primary} />
              <Text style={styles.inputLabel}>Berat Laundry</Text>
            </View>
            <View style={styles.inputWithUnitContainer}>
              <TextInput
                style={styles.unitTextInput}
                placeholder="Masukkan berat dalam kg"
                placeholderTextColor={COLORS.textMuted}
                value={weight}
                onChangeText={setWeight}
                keyboardType="numeric"
              />
              <View style={styles.unitBadge}>
                <Text style={styles.unitBadgeText}>{selectedService.unit}</Text>
              </View>
            </View>
            <Text style={styles.helperText}>
              Perkiraan: 1 kg biasanya setara dengan 4–5 potong pakaian harian
            </Text>
          </View>

          {/* ============================================================== */}
          {/* FORM SECTION 4: METODE PENGANTARAN (Pressable Tabs)           */}
          {/* ============================================================== */}
          <View style={styles.formGroup}>
            <View style={styles.labelRow}>
              <IconSymbol name="bicycle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.inputLabel}>Opsi Penjemputan</Text>
            </View>

            <View style={styles.optionRow}>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setPickupOption('antar');
                }}
                style={[
                  styles.optionButton,
                  // INLINE STYLING: Active state
                  {
                    backgroundColor: pickupOption === 'antar' ? COLORS.primary : COLORS.surface,
                    borderColor: pickupOption === 'antar' ? COLORS.primary : COLORS.border,
                  },
                ]}
              >
                <IconSymbol
                  name="bicycle"
                  size={16}
                  color={pickupOption === 'antar' ? '#FFFFFF' : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.optionButtonText,
                    { color: pickupOption === 'antar' ? '#FFFFFF' : COLORS.textSecondary },
                  ]}
                >
                  Kurir Antar-Jemput
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setPickupOption('jemput');
                }}
                style={[
                  styles.optionButton,
                  // INLINE STYLING: Active state
                  {
                    backgroundColor: pickupOption === 'jemput' ? COLORS.primary : COLORS.surface,
                    borderColor: pickupOption === 'jemput' ? COLORS.primary : COLORS.border,
                  },
                ]}
              >
                <IconSymbol
                  name="walk"
                  size={16}
                  color={pickupOption === 'jemput' ? '#FFFFFF' : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.optionButtonText,
                    { color: pickupOption === 'jemput' ? '#FFFFFF' : COLORS.textSecondary },
                  ]}
                >
                  Antar Mandiri ke Outlet
                </Text>
              </Pressable>
            </View>
          </View>

          {/* ============================================================== */}
          {/* FORM SECTION 4B: MODUL 5 - ALAMAT & TITIK GPS (expo-location)  */}
          {/* ============================================================== */}
          {pickupOption === 'antar' && (
            <View style={styles.formGroup}>
              <View style={styles.sectionHeaderInline}>
                <View style={styles.labelRowInline}>
                  <IconSymbol name="location-outline" size={16} color={COLORS.primary} />
                  <Text style={styles.inputLabel}>Alamat & Titik GPS Penjemputan</Text>
                </View>

                <Pressable
                  onPress={handleDetectGpsLocation}
                  disabled={isLocating}
                  style={({ pressed }) => [
                    styles.gpsActionChip,
                    { opacity: isLocating ? 0.65 : pressed ? 0.85 : 1 },
                  ]}
                >
                  {isLocating ? (
                    <ActivityIndicator size="small" color={COLORS.primaryDark} />
                  ) : (
                    <IconSymbol name="navigate-outline" size={14} color={COLORS.primaryDark} />
                  )}
                  <Text style={styles.gpsActionChipText}>
                    {isLocating ? 'Mengambil GPS...' : 'Ambil Titik GPS'}
                  </Text>
                </Pressable>
              </View>

              <TextInput
                style={[styles.textInput, styles.addressInput]}
                placeholder="Ketik alamat penjemputan atau tekan 'Ambil Titik GPS'"
                placeholderTextColor={COLORS.textMuted}
                value={pickupAddress}
                onChangeText={setPickupAddress}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
              />

              {/* Kartu Koordinat GPS & Estimasi Jarak Haversine */}
              {pickupLocation && (
                <View style={styles.gpsResultCard}>
                  <View style={styles.gpsResultHeader}>
                    <View style={styles.gpsStatusPill}>
                      <IconSymbol name="checkmark-circle" size={13} color={COLORS.statusSuccess} />
                      <Text style={styles.gpsStatusPillText}>GPS Terkunci</Text>
                    </View>
                    <Text style={styles.gpsTimestampText}>{pickupLocation.capturedAt}</Text>
                  </View>

                  <View style={styles.gpsMetricsRow}>
                    <View style={styles.gpsMetricItem}>
                      <Text style={styles.gpsMetricLabel}>Koordinat</Text>
                      <Text style={styles.gpsMetricValue} numberOfLines={1}>
                        {pickupLocation.latitude.toFixed(5)}, {pickupLocation.longitude.toFixed(5)}
                      </Text>
                    </View>

                    <View style={styles.gpsMetricDivider} />

                    <View style={styles.gpsMetricSmall}>
                      <Text style={styles.gpsMetricLabel}>Akurasi</Text>
                      <Text style={styles.gpsMetricValue}>
                        {pickupLocation.accuracyMeters !== null
                          ? `±${pickupLocation.accuracyMeters} m`
                          : 'Standar'}
                      </Text>
                    </View>

                    <View style={styles.gpsMetricDivider} />

                    <View style={styles.gpsMetricSmall}>
                      <Text style={styles.gpsMetricLabel}>Ke Outlet</Text>
                      <Text style={styles.gpsMetricValue}>
                        {formatDistanceLabel(pickupLocation.distanceKmFromOutlet)}
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Penanganan Izin Lokasi Ditolak / Error Tanpa Crash */}
              {locationNotice && (
                <View style={styles.locationWarningCard}>
                  <IconSymbol name="warning-outline" size={16} color={COLORS.statusWarning} />
                  <View style={styles.locationWarningContent}>
                    <Text style={styles.locationWarningText}>{locationNotice}</Text>
                    {locationDeniedPermanent && (
                      <Pressable onPress={openDeviceSettings} style={styles.openSettingsBtn}>
                        <IconSymbol name="settings-outline" size={13} color={COLORS.primaryDark} />
                        <Text style={styles.openSettingsBtnText}>Buka Pengaturan Perangkat</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* ============================================================== */}
          {/* FORM SECTION 4C: MODUL 5 - FOTO KONDISI CUCIAN (expo-camera)   */}
          {/* ============================================================== */}
          <View style={styles.formGroup}>
            <View style={styles.labelRow}>
              <IconSymbol name="camera-outline" size={16} color={COLORS.primary} />
              <Text style={styles.inputLabel}>Foto Kondisi Pakaian / Nota (Opsional)</Text>
            </View>

            {laundryPhotoUri ? (
              <View style={[styles.photoPreviewCard, SHADOWS.subtle]}>
                <Image
                  source={{ uri: laundryPhotoUri }}
                  style={styles.photoPreviewThumb}
                  resizeMode="cover"
                />
                <View style={styles.photoPreviewBody}>
                  <View style={styles.photoBadgeRow}>
                    <IconSymbol name="checkmark-circle" size={14} color={COLORS.statusSuccess} />
                    <Text style={styles.photoBadgeTitle}>Foto Cucian Terlampir</Text>
                  </View>
                  <Text style={styles.photoPreviewHint}>
                    Siap digunakan sebagai dokumentasi awal kondisi pakaian atau nota serah terima.
                  </Text>
                  <View style={styles.photoActionRow}>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setIsCameraModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        styles.photoActionBtnSecondary,
                        { opacity: pressed ? 0.8 : 1 },
                      ]}
                    >
                      <IconSymbol name="camera-outline" size={14} color={COLORS.primaryDark} />
                      <Text style={styles.photoActionBtnSecondaryText}>Foto Ulang</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setLaundryPhotoUri(null);
                      }}
                      style={({ pressed }) => [
                        styles.photoActionBtnDanger,
                        { opacity: pressed ? 0.8 : 1 },
                      ]}
                    >
                      <IconSymbol name="trash-outline" size={14} color={COLORS.statusDanger} />
                      <Text style={styles.photoActionBtnDangerText}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setIsCameraModalVisible(true);
                }}
                style={({ pressed }) => [
                  styles.cameraPromptCard,
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={styles.cameraPromptIconCircle}>
                  <IconSymbol name="camera-outline" size={22} color={COLORS.primary} />
                </View>
                <View style={styles.cameraPromptTextCol}>
                  <Text style={styles.cameraPromptTitle}>Ambil Foto Cucian / Nota</Text>
                  <Text style={styles.cameraPromptSub}>
                    Dokumentasikan pakaian bernoda atau jumlah item dengan kamera (expo-camera)
                  </Text>
                </View>
                <IconSymbol name="chevron-forward" size={18} color={COLORS.primary} />
              </Pressable>
            )}
          </View>

          {/* ============================================================== */}
          {/* FORM SECTION 5: CATATAN (TextInput)                            */}
          {/* ============================================================== */}
          <View style={styles.formGroup}>
            <View style={styles.labelRow}>
              <IconSymbol name="document-text-outline" size={16} color={COLORS.primary} />
              <Text style={styles.inputLabel}>Catatan</Text>
            </View>
            <TextInput
              style={[styles.textInput, styles.multilineInput]}
              placeholder="Contoh: pakaian bayi, warna khusus, dll."
              placeholderTextColor={COLORS.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          {/* ============================================================== */}
          {/* ESTIMASI HARGA & RINGKASAN                                      */}
          {/* ============================================================== */}
          <View style={[styles.estimateCard, SHADOWS.card]}>
            <View style={styles.estimateHeader}>
              <Text style={styles.estimateHeaderTitle}>Ringkasan Biaya</Text>
              <Text style={styles.estimateHeaderSub}>Estimasi Total</Text>
            </View>

            <View style={styles.estimateDetailRow}>
              <Text style={styles.estimateDetailLabel} numberOfLines={1}>
                {selectedService.name} ({numericWeight} {selectedService.unit})
              </Text>
              <Text style={styles.estimateDetailValue} numberOfLines={1}>
                {formatRupiah(estimatedPrice)}
              </Text>
            </View>

            <View style={styles.estimateDetailRow}>
              <Text style={styles.estimateDetailLabel}>Biaya Antar-Jemput</Text>
              <Text style={[styles.estimateDetailValue, { color: COLORS.statusSuccess }]}>
                {pickupOption === 'antar' ? 'Gratis (Promo)' : 'Rp0'}
              </Text>
            </View>

            <View style={styles.estimateDivider} />

            <View style={styles.totalPriceRow}>
              <View>
                <Text style={styles.totalLabel}>Estimasi Harga</Text>
                <Text style={styles.totalDisclaimer}>*Dihitung otomatis per unit</Text>
              </View>
              {/* Output fungsi formatRupiah */}
              <Text style={styles.totalValue}>{formatRupiah(estimatedPrice)}</Text>
            </View>
          </View>

          {/* ============================================================== */}
          {/* TOMBOL PESAN SEKARANG                                          */}
          {/* ============================================================== */}
          <View style={styles.submitSection}>
            <CustomButton
              title={
                isMutating
                  ? 'Menyimpan ke Cloud...'
                  : isRedirecting
                  ? 'Membuka Halaman Status...'
                  : 'Pesan Sekarang'
              }
              onPress={handleSubmitOrder}
              variant="primary"
              size="large"
              icon="send"
              disabled={isMutating || isRedirecting}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal Kamera Native (Modul 5: expo-camera) */}
      <CameraCaptureModal
        visible={isCameraModalVisible}
        onClose={() => setIsCameraModalVisible(false)}
        onPhotoCaptured={(uri) => setLaundryPhotoUri(uri)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  screenHeader: {
    marginTop: 10,
    marginBottom: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignSelf: 'flex-start',
    gap: 4,
  },
  headerNavBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  headerQuickLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryLight,
    gap: 4,
  },
  headerQuickLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  successBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 20,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.statusSuccess,
    borderWidth: 1,
    borderColor: COLORS.statusSuccessBorder,
  },
  successIconWrapper: {
    marginBottom: 8,
  },
  successTextContainer: {
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.statusSuccess,
    marginBottom: 4,
  },
  successDesc: {
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  boldOrderId: {
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  successDetailText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cloudSyncBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginTop: 6,
  },
  successActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  successActionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  formGroup: {
    marginBottom: 20,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 6,
  },
  textInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  multilineInput: {
    minHeight: 70,
    paddingTop: 12,
  },
  servicesChipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  serviceOptionCard: {
    width: '48%',
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    padding: 12,
  },
  serviceOptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  serviceOptionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: COLORS.primary,
  },
  serviceOptionName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  serviceOptionPrice: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  inputWithUnitContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  unitTextInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  unitBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unitBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  optionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 6,
  },
  optionButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeaderInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  labelRowInline: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.statusProcessBorder,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.full,
  },
  gpsActionChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  addressInput: {
    minHeight: 62,
    paddingTop: 12,
  },
  gpsResultCard: {
    marginTop: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  gpsResultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  gpsStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.statusSuccessBg,
    borderWidth: 1,
    borderColor: COLORS.statusSuccessBorder,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: RADIUS.full,
  },
  gpsStatusPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.statusSuccess,
  },
  gpsTimestampText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  gpsMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gpsMetricItem: {
    flex: 1.5,
    minWidth: 0,
  },
  gpsMetricSmall: {
    flex: 0.8,
    minWidth: 0,
  },
  gpsMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.primaryLight,
  },
  gpsMetricLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  gpsMetricValue: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  locationWarningCard: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.statusWarningBg,
    borderWidth: 1,
    borderColor: COLORS.statusWarningBorder,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  locationWarningContent: {
    flex: 1,
  },
  locationWarningText: {
    fontSize: 11,
    color: '#92400E',
    lineHeight: 16,
  },
  openSettingsBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: RADIUS.full,
  },
  openSettingsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  cameraPromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderStyle: 'dashed',
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 12,
  },
  cameraPromptIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraPromptTextCol: {
    flex: 1,
  },
  cameraPromptTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  cameraPromptSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 15,
  },
  photoPreviewCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 12,
    alignItems: 'center',
  },
  photoPreviewThumb: {
    width: 78,
    height: 78,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceSubtle,
  },
  photoPreviewBody: {
    flex: 1,
  },
  photoBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  photoBadgeTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  photoPreviewHint: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 15,
    marginBottom: 8,
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  photoActionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
  },
  photoActionBtnSecondaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  photoActionBtnDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.statusDangerBg,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
  },
  photoActionBtnDangerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.statusDanger,
  },
  estimateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  estimateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  estimateHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  estimateHeaderSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  estimateDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  estimateDetailLabel: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  estimateDetailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  estimateDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 12,
  },
  totalPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  totalDisclaimer: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  submitSection: {
    marginBottom: 20,
  },
});
