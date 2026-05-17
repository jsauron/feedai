import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const AVATAR_DIR = 'feedai-profile-avatars';
const AVATAR_STORAGE_PREFIX = 'feedai.profile.avatar.';

function storageKey(userId: string): string {
  return `${AVATAR_STORAGE_PREFIX}${userId}`;
}

function safeFilePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'user';
}

function avatarDirectory(): Directory {
  const dir = new Directory(Paths.document, AVATAR_DIR);
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  return dir;
}

export async function getProfileAvatarOverride(userId: string): Promise<string | null> {
  const uri = await AsyncStorage.getItem(storageKey(userId));
  if (!uri) return null;

  const file = new File(uri);
  if (!file.exists) {
    await AsyncStorage.removeItem(storageKey(userId));
    return null;
  }

  return uri;
}

export async function pickAndPersistProfileAvatar(userId: string): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Autorise l’accès à la photothèque dans Réglages.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });

  if (result.canceled || !result.assets[0]?.uri) {
    return null;
  }

  const previousUri = await AsyncStorage.getItem(storageKey(userId));
  const edited = await ImageManipulator.manipulateAsync(
    result.assets[0].uri,
    [{ resize: { width: 512, height: 512 } }],
    { compress: 0.88, format: ImageManipulator.SaveFormat.JPEG },
  );

  const dir = avatarDirectory();
  const fileName = `${safeFilePart(userId)}-${Date.now()}.jpg`;
  const dest = new File(dir, fileName);
  const src = new File(edited.uri);
  src.copy(dest);

  await AsyncStorage.setItem(storageKey(userId), dest.uri);

  if (previousUri && previousUri !== dest.uri) {
    const previousFile = new File(previousUri);
    if (previousFile.exists && previousUri.includes(AVATAR_DIR)) {
      previousFile.delete();
    }
  }

  return dest.uri;
}

export async function clearProfileAvatarOverride(userId: string): Promise<void> {
  const uri = await AsyncStorage.getItem(storageKey(userId));
  await AsyncStorage.removeItem(storageKey(userId));
  if (!uri) return;

  const file = new File(uri);
  if (file.exists && uri.includes(AVATAR_DIR)) {
    file.delete();
  }
}
