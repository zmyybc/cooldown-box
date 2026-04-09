String formatRemainingTime(DateTime endAt) {
  final now = DateTime.now();
  final diff = endAt.difference(now);

  if (diff.isNegative) {
    return '已到期';
  }

  final days = diff.inDays;
  final hours = diff.inHours - days * 24;
  final minutes = diff.inMinutes - days * 24 * 60 - hours * 60;

  if (days > 0) {
    if (hours > 0) {
      return '还剩 $days 天 $hours 小时';
    }
    return '还剩 $days 天';
  }

  if (hours > 0) {
    if (minutes > 0) {
      return '还剩 $hours 小时 $minutes 分钟';
    }
    return '还剩 $hours 小时';
  }

  if (minutes > 0) {
    return '还剩 $minutes 分钟';
  }

  return '即将到期';
}
