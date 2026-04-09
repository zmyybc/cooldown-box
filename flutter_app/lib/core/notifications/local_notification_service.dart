import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/timezone.dart' as tz;
import 'package:timezone/data/latest_all.dart' as tz_data;

import '../../domain/entities/item.dart';

class LocalNotificationService {
  LocalNotificationService._();

  static final LocalNotificationService _instance = LocalNotificationService._();
  static LocalNotificationService get instance => _instance;

  final FlutterLocalNotificationsPlugin _plugin =
      FlutterLocalNotificationsPlugin();

  bool _initialized = false;
  bool _available = false;

  bool get isAvailable => _available;

  Future<void> initialize() async {
    if (_initialized) return;

    try {
      tz_data.initializeTimeZones();

      const android = AndroidInitializationSettings('@mipmap/ic_launcher');
      const darwin = DarwinInitializationSettings();
      const linux = LinuxInitializationSettings(
        defaultActionName: 'Open',
      );
      const initSettings = InitializationSettings(
        android: android,
        iOS: darwin,
        macOS: darwin,
        linux: linux,
      );

      final result = await _plugin.initialize(
        initSettings,
        onDidReceiveNotificationResponse: _onNotificationResponse,
      );

      _available = result ?? false;
      _initialized = true;
    } catch (error) {
      if (kDebugMode) {
        print('LocalNotificationService init failed: $error');
      }
      _available = false;
      _initialized = true;
    }
  }

  Future<void> scheduleItemExpiryNotification(Item item) async {
    if (!_available) return;

    try {
      final scheduledDate = item.cooldownEndAt;
      if (scheduledDate.isBefore(DateTime.now())) {
        return;
      }

      await _plugin.zonedSchedule(
        item.id.hashCode,
        '冷静期结束：${item.title}',
        '你的冷静期已经结束，现在可以做出最终判决了。',
        tz.TZDateTime.from(scheduledDate, tz.local),
        const NotificationDetails(
          android: AndroidNotificationDetails(
            'cooldown_expiry_channel',
            '冷静期到期提醒',
            channelDescription: '当冷静期结束时通知用户进行最终判决',
            importance: Importance.high,
            priority: Priority.high,
          ),
          iOS: DarwinNotificationDetails(),
          macOS: DarwinNotificationDetails(),
          linux: LinuxNotificationDetails(),
        ),
        androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
        uiLocalNotificationDateInterpretation:
            UILocalNotificationDateInterpretation.absoluteTime,
        payload: item.id,
      );
    } catch (error) {
      if (kDebugMode) {
        print('scheduleItemExpiryNotification failed: $error');
      }
    }
  }

  Future<void> cancelNotification(String itemId) async {
    if (!_available) return;
    try {
      await _plugin.cancel(itemId.hashCode);
    } catch (error) {
      if (kDebugMode) {
        print('cancelNotification failed: $error');
      }
    }
  }

  Future<void> showTestNotification() async {
    if (!_available) return;
    try {
      await _plugin.show(
        0,
        '本地提醒测试',
        '如果你看到了这条通知，说明本地推送功能已开启。',
        const NotificationDetails(
          android: AndroidNotificationDetails(
            'cooldown_expiry_channel',
            '冷静期到期提醒',
            channelDescription: '当冷静期结束时通知用户进行最终判决',
            importance: Importance.high,
            priority: Priority.high,
          ),
          iOS: DarwinNotificationDetails(),
          macOS: DarwinNotificationDetails(),
          linux: LinuxNotificationDetails(),
        ),
        payload: 'test',
      );
    } catch (error) {
      if (kDebugMode) {
        print('showTestNotification failed: $error');
      }
    }
  }

  void _onNotificationResponse(NotificationResponse response) {
    if (kDebugMode) {
      print('Notification tapped: ${response.payload}');
    }
  }
}
