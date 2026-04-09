class AppConfig {
  const AppConfig({
    required this.apiBaseUrl,
    required this.useMockRepository,
    required this.localStorageDriver,
  });

  factory AppConfig.fromEnvironment() {
    const apiBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: '');
    const useMock = bool.fromEnvironment('USE_MOCK_REPOSITORY', defaultValue: true);
    const localStorageDriver = String.fromEnvironment(
      'LOCAL_STORAGE_DRIVER',
      defaultValue: 'sqlite',
    );
    return AppConfig(
      apiBaseUrl: apiBaseUrl,
      useMockRepository: useMock || apiBaseUrl.isEmpty,
      localStorageDriver: localStorageDriver,
    );
  }

  final String apiBaseUrl;
  final bool useMockRepository;
  final String localStorageDriver;

  String get dataModeLabel => useMockRepository ? '本地优先' : '真实 API';

  String get apiTargetLabel => apiBaseUrl.isEmpty ? '未配置 API_BASE_URL' : apiBaseUrl;

  bool get useSqliteLocalStore => localStorageDriver == 'sqlite';
}
