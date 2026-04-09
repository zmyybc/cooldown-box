import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/product_prefill.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/enums/source_type.dart';
import '../shared/providers.dart';

class ItemCreatePage extends ConsumerStatefulWidget {
  const ItemCreatePage({super.key});

  @override
  ConsumerState<ItemCreatePage> createState() => _ItemCreatePageState();
}

class _ItemCreatePageState extends ConsumerState<ItemCreatePage> {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _priceController = TextEditingController();
  final _needReasonController = TextEditingController();
  final _needNowController = TextEditingController();
  final _affordController = TextEditingController();
  final _regretController = TextEditingController();
  int _desireLevel = 3;
  int _cooldownDays = 3;
  SourceType _sourceType = SourceType.manual;
  bool _isSubmitting = false;
  bool _shouldPersistDraftOnDispose = true;
  bool _didRestoreDraft = false;

  @override
  void initState() {
    super.initState();
  }

  Future<void> _restoreDraft() async {
    if (_didRestoreDraft) return;
    final draft = await ref.read(draftRepositoryProvider).loadDraft();
    _didRestoreDraft = true;
    if (draft == null || !mounted) return;

    setState(() {
      _titleController.text = draft.title;
      _priceController.text = draft.price;
      _needReasonController.text = draft.needReason;
      _needNowController.text = draft.answerNeedNow;
      _affordController.text = draft.answerAfford;
      _regretController.text = draft.answerRegret;
      _desireLevel = draft.desireLevel;
      _cooldownDays = draft.cooldownDays;
      _sourceType = draft.sourceType;
    });
  }

  Future<void> _tryAutoFillFromClipboard() async {
    final clipboard = await Clipboard.getData('text/plain');
    final text = clipboard?.text?.trim() ?? '';
    if (text.isEmpty) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('剪贴板中没有发现内容')),
      );
      return;
    }
    if (!_isUrl(text)) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('剪贴板内容不是有效的链接')),
      );
      return;
    }

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('正在尝试解析链接...')),
    );

    final service = ref.read(networkEnhancementServiceProvider);
    final prefill = await service.parseUrl(text);

    if (!mounted) return;
    if (prefill == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('无法从链接提取信息，请手动填写。')),
      );
      return;
    }

    _applyPrefill(prefill);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('已自动填充部分信息。')),
    );
  }

  Future<void> _pickScreenshot() async {
    // Placeholder for OCR upload. In local-first mode this falls back to noop.
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('截图识别功能占位（当前未接入真实 OCR）')),
    );
  }

  void _applyPrefill(ProductPrefill prefill) {
    setState(() {
      if (prefill.title != null) {
        _titleController.text = prefill.title!;
      }
      if (prefill.price != null) {
        _priceController.text = prefill.price!.toStringAsFixed(prefill.price!.truncateToDouble() == prefill.price! ? 0 : 2);
      }
      if (prefill.sourceType != null) {
        _sourceType = prefill.sourceType!;
      }
    });
  }

  bool _isUrl(String text) {
    return Uri.tryParse(text)?.hasScheme ?? false;
  }

  Future<void> _saveDraft() async {
    final draft = ItemCreateDraft(
      title: _titleController.text,
      price: _priceController.text,
      needReason: _needReasonController.text,
      cooldownDays: _cooldownDays,
      desireLevel: _desireLevel,
      sourceType: _sourceType,
      answerNeedNow: _needNowController.text,
      answerAfford: _affordController.text,
      answerRegret: _regretController.text,
    );
    await ref.read(draftRepositoryProvider).saveDraft(draft);
  }

  @override
  void dispose() {
    if (_shouldPersistDraftOnDispose) {
      _saveDraft();
    }
    _titleController.dispose();
    _priceController.dispose();
    _needReasonController.dispose();
    _needNowController.dispose();
    _affordController.dispose();
    _regretController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_isSubmitting || !_formKey.currentState!.validate()) return;

    setState(() {
      _isSubmitting = true;
    });

    try {
      await ref.read(itemStoreProvider.notifier).createItem(
        title: _titleController.text.trim(),
        price: double.tryParse(_priceController.text.trim()) ?? 0,
        desireLevel: _desireLevel,
        cooldownDays: _cooldownDays,
        sourceType: _sourceType,
        needReason: _needReasonController.text.trim(),
        questionAnswers: [
          QuestionAnswer(questionKey: 'need_now', questionText: '我真的需要它吗？', answerText: _needNowController.text.trim()),
          QuestionAnswer(questionKey: 'afford', questionText: '我能轻松承担这个价格吗？', answerText: _affordController.text.trim()),
          QuestionAnswer(questionKey: 'regret', questionText: '如果买了会后悔吗？', answerText: _regretController.text.trim()),
        ],
      );

      _shouldPersistDraftOnDispose = false;
      await ref.read(draftRepositoryProvider).clearDraft();
      if (!mounted) return;
      context.pop();
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('创建失败：$error')),
      );
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final localStore = ref.watch(localDataStoreProvider);
    if (localStore.hasValue && !_didRestoreDraft) {
      Future.microtask(_restoreDraft);
    }

    final recommendation = _desireLevel >= 4 ? 5 : 3;

    if (localStore.isLoading && !_didRestoreDraft) {
      return Scaffold(
        appBar: AppBar(title: const Text('关进冷静仓')),
        body: const SafeArea(
          child: Center(child: CircularProgressIndicator()),
        ),
      );
    }

    if (localStore.hasError && !_didRestoreDraft) {
      return Scaffold(
        appBar: AppBar(title: const Text('关进冷静仓')),
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Text('本地存储初始化失败：${localStore.error}'),
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('关进冷静仓')),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text('当前建议冷静 $recommendation 天。高购买欲默认拉长等待时间。'),
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: [
                  OutlinedButton.icon(
                    onPressed: _tryAutoFillFromClipboard,
                    icon: const Icon(Icons.link),
                    label: const Text('粘贴链接自动填充'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _pickScreenshot,
                    icon: const Icon(Icons.image),
                    label: const Text('上传截图'),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _titleController,
                decoration: const InputDecoration(labelText: '商品名称'),
                validator: (value) => (value == null || value.trim().isEmpty) ? '请输入商品名称' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _priceController,
                decoration: const InputDecoration(labelText: '价格'),
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                validator: (value) => (double.tryParse(value ?? '') ?? 0) > 0 ? null : '请输入有效价格',
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<SourceType>(
                initialValue: _sourceType,
                decoration: const InputDecoration(labelText: '来源'),
                items: SourceType.values.map((source) {
                  return DropdownMenuItem(
                    value: source,
                    child: Text(source.name),
                  );
                }).toList(),
                onChanged: (value) => setState(() => _sourceType = value ?? SourceType.manual),
              ),
              const SizedBox(height: 16),
              Text('购买欲：$_desireLevel'),
              Slider(
                value: _desireLevel.toDouble(),
                min: 1,
                max: 5,
                divisions: 4,
                label: '$_desireLevel',
                onChanged: (value) => setState(() => _desireLevel = value.round()),
              ),
              Text('冷静期：$_cooldownDays 天'),
              Slider(
                value: _cooldownDays.toDouble(),
                min: 3,
                max: 7,
                divisions: 4,
                label: '$_cooldownDays',
                onChanged: (value) => setState(() => _cooldownDays = value.round()),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _needReasonController,
                decoration: const InputDecoration(labelText: '为什么想买'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _needNowController,
                decoration: const InputDecoration(labelText: '我真的需要它吗？'),
                minLines: 2,
                maxLines: 3,
                validator: (value) => (value == null || value.trim().length < 4) ? '答案至少 4 个字' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _affordController,
                decoration: const InputDecoration(labelText: '我能轻松承担这个价格吗？'),
                minLines: 2,
                maxLines: 3,
                validator: (value) => (value == null || value.trim().length < 4) ? '答案至少 4 个字' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _regretController,
                decoration: const InputDecoration(labelText: '如果买了会后悔吗？'),
                minLines: 2,
                maxLines: 3,
                validator: (value) => (value == null || value.trim().length < 4) ? '答案至少 4 个字' : null,
              ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _isSubmitting ? null : _submit,
                child: Text(_isSubmitting ? '提交中...' : '加入冷静仓'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
