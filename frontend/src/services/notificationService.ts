import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Ensure notifications display even when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const MORNING_CHECKIN_ID = 'cove-morning-anchor';
export const EVENING_WINDDOWN_ID = 'cove-evening-winddown';

class NotificationService {
  private isConfigured = false;

  public async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'web') return false;

    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        return false;
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('cove-reminders', {
          name: 'Cove Daily Reminders',
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#9CAF88',
        });
      }

      this.isConfigured = true;
      return true;
    } catch (e) {
      console.warn('[NotificationService] Permission request failed:', e);
      return false;
    }
  }

  public async checkPermissionStatus(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      const { status } = await Notifications.getPermissionsAsync();
      return status === 'granted';
    } catch {
      return false;
    }
  }

  /**
   * Schedules recurring gentle daily reminders:
   * 1. Morning Launchpad (e.g. 09:00): Check daily capacity and pick 1 anchor task.
   * 2. Evening Wind-down (e.g. 21:00): Review completed tasks and roll over without guilt.
   */
  public async scheduleDailyReminders(
    morningHour: number = 9,
    morningMinute: number = 0,
    eveningHour: number = 21,
    eveningMinute: number = 0
  ): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      const hasPermission = await this.checkPermissionStatus();
      if (!hasPermission) return;

      // Cancel existing to prevent duplicate stacking
      await this.cancelAllDailyReminders();

      // 1. Morning Anchor Notification
      await Notifications.scheduleNotificationAsync({
        identifier: MORNING_CHECKIN_ID,
        content: {
          title: '🌅 Morning Energy Check-in',
          body: 'How are your spoons today? Open Cove to view your daily capacity and set 1 gentle anchor.',
          sound: true,
          data: { screen: 'home' }
        },
        trigger: {
          hour: morningHour,
          minute: morningMinute,
          repeats: true,
          channelId: 'cove-reminders'
        } as any
      });

      // 2. Evening Wind-down Notification
      await Notifications.scheduleNotificationAsync({
        identifier: EVENING_WINDDOWN_ID,
        content: {
          title: '🌙 Evening Wind-down & Zero-Guilt Rollover',
          body: 'Your day is complete. Snowplow unfinished tasks to tomorrow and rest without guilt.',
          sound: true,
          data: { screen: 'home' }
        },
        trigger: {
          hour: eveningHour,
          minute: eveningMinute,
          repeats: true,
          channelId: 'cove-reminders'
        } as any
      });
    } catch (e) {
      console.warn('[NotificationService] Failed to schedule reminders:', e);
    }
  }

  public async cancelAllDailyReminders(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelScheduledNotificationAsync(MORNING_CHECKIN_ID);
      await Notifications.cancelScheduledNotificationAsync(EVENING_WINDDOWN_ID);
    } catch (e) {
      console.warn('[NotificationService] Failed to cancel notifications:', e);
    }
  }

  /**
   * Fires a test notification in 3 seconds to confirm device functionality.
   */
  public async sendTestNotification(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) return false;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🌿 Cove Gentle Notification',
          body: 'Notifications are connected! You will receive gentle morning check-ins and evening wind-downs.',
          sound: true
        },
        trigger: {
          seconds: 3,
          channelId: 'cove-reminders'
        } as any
      });
      return true;
    } catch (e) {
      console.warn('[NotificationService] Test notification failed:', e);
      return false;
    }
  }
}

export const notificationService = new NotificationService();
