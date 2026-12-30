import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  FileJson,
  FolderOpen,
  ImagePlus,
  Loader2,
  MapPin,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export interface UploadedPhotoRecord {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  sizeBytes: number;
  mimeType: string;
  category: string;
  locationNote: string;
  description: string;
  contributor: string;
  uploadedAt: string;
}

interface UploadsApiResponse {
  ok: boolean;
  storageMode: string;
  gcsBucket: string | null;
  localDirectory: string;
  count: number;
  items: UploadedPhotoRecord[];
}

interface PhotoUploadModalProps {
  open: boolean;
  defaultLocationHint?: string;
  onClose: () => void;
  onOpenLightbox: (doc: { src: string; title: string; note: string }) => void;
  onCountChange?: (count: number) => void;
}

const PHOTO_CATEGORIES = [
  '塔楼外立面与塔冠细节',
  '1F架空层与中央园林实景',
  '高区阳台看山看海视野',
  '北侧运动公园与隔音棚',
  '育才求真学校与周边道路',
];

export const PhotoUploadModal: React.FC<PhotoUploadModalProps> = ({
  open,
  defaultLocationHint = '',
  onClose,
  onOpenLightbox,
  onCountChange,
}) => {
  const [activeTab, setActiveTab] = useState<'submit' | 'backend'>('submit');
  const [items, setItems] = useState<UploadedPhotoRecord[]>([]);
  const [storageMeta, setStorageMeta] = useState<{
    mode: string;
    gcsBucket: string | null;
    localDir: string;
  }>({
    mode: 'local-disk',
    gcsBucket: null,
    localDir: 'data/user-uploads/files',
  });

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [category, setCategory] = useState<string>(PHOTO_CATEGORIES[0]);
  const [locationNote, setLocationNote] = useState<string>(defaultLocationHint);
  const [description, setDescription] = useState<string>('');
  const [contributor, setContributor] = useState<string>('');

  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultLocationHint && !locationNote) {
      setLocationNote(defaultLocationHint);
    }
  }, [defaultLocationHint]);

  useEffect(() => {
    const urls = selectedFiles.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [selectedFiles]);

  const fetchUploads = async () => {
    setLoadingList(true);
    try {
      const resp = await fetch('/api/uploads');
      const data: UploadsApiResponse = await resp.json();
      if (data.ok && Array.isArray(data.items)) {
        setItems(data.items);
        setStorageMeta({
          mode: data.storageMode,
          gcsBucket: data.gcsBucket,
          localDir: data.localDirectory,
        });
        onCountChange?.(data.items.length);
      }
    } catch {
      // silent background fetch fallback
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchUploads();
    }
  }, [open]);

  if (!open) return null;

  const appendFiles = (incoming: FileList | File[]) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const arr = Array.from(incoming).filter(
      (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)
    );
    if (arr.length === 0) {
      setErrorMsg('请选择 JPG、PNG、WEBP 或 HEIC 格式的照片文件，重新添加即可。');
      return;
    }
    const merged = [...selectedFiles, ...arr].slice(0, 6);
    setSelectedFiles(merged);
  };

  const removePendingFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setErrorMsg('请先添加至少 1 张实景照片后再提交。');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const fd = new FormData();
      selectedFiles.forEach((f) => fd.append('photos', f));
      fd.append('category', category);
      fd.append('locationNote', locationNote.trim());
      fd.append('description', description.trim());
      fd.append('contributor', contributor.trim() || '热心业主');

      const resp = await fetch('/api/uploads', {
        method: 'POST',
        body: fd,
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || '上传未成功，请检查网络或缩小图片体积后重试。');
      }

      setSelectedFiles([]);
      setDescription('');
      setSuccessMsg(`已成功上传 ${data.addedCount} 张实景照片并同步至后台图库，可用于后续三维细节校准。`);
      await fetchUploads();
      setActiveTab('backend');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : '上传失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      const resp = await fetch(`/api/uploads/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        const next = items.filter((it) => it.id !== id);
        setItems(next);
        onCountChange?.(next.length);
      }
    } catch {
      setErrorMsg('删除照片记录失败，请刷新后重试。');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="gallery-backdrop" onClick={onClose}>
      <section
        className="upload-modal-panel"
        aria-label="业主实景照片投稿与后台图库"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inspector-header">
          <div>
            <h2 className="inspector-title">深铁熙府实景照片共创 · 上传与后台图库</h2>
            <p className="inspector-subtitle">
              业主上传的现场照片将原图归档至后台存储，供后续持续精修建筑立面、园林与周边地形细节
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            aria-label="关闭实景上传窗口"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="upload-tab-bar" role="tablist" aria-label="上传与后台管理切换">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'submit'}
            className={`upload-tab-btn ${activeTab === 'submit' ? 'upload-tab-btn-active' : ''}`}
            onClick={() => setActiveTab('submit')}
          >
            <Upload size={14} strokeWidth={1.8} />
            <span>上传现场实景图</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'backend'}
            className={`upload-tab-btn ${activeTab === 'backend' ? 'upload-tab-btn-active' : ''}`}
            onClick={() => setActiveTab('backend')}
          >
            <FolderOpen size={14} strokeWidth={1.8} />
            <span>
              后台已收实景库（<span className="mono-num">{items.length}</span> 张）
            </span>
          </button>
        </div>

        {errorMsg && (
          <div className="upload-alert upload-alert-error" role="alert">
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="upload-alert upload-alert-success" role="status">
            <CheckCircle2 size={15} strokeWidth={1.8} />
            <span>{successMsg}</span>
          </div>
        )}

        {activeTab === 'submit' ? (
          <form className="upload-form" onSubmit={handleSubmit}>
            <div
              className={`upload-dropzone ${dragActive ? 'upload-dropzone-active' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.length) {
                  appendFiles(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) {
                    appendFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <div className="upload-dropzone-icon">
                <ImagePlus size={22} strokeWidth={1.8} />
              </div>
              <p className="upload-dropzone-title">点击选择或拖拽现场实景照片至此处</p>
              <p className="upload-dropzone-hint">
                单次最多可传 6 张原图（支持 JPG / PNG / WEBP / HEIC，单张上限 15MB）
              </p>
            </div>

            {selectedFiles.length > 0 && (
              <div className="pending-preview-strip">
                {selectedFiles.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} className="pending-thumb-card">
                    <img src={previews[idx]} alt={file.name} className="pending-thumb-img" />
                    <div className="pending-thumb-meta">
                      <span className="pending-thumb-name">{file.name}</span>
                      <span className="mono-num">{formatSize(file.size)}</span>
                    </div>
                    <button
                      type="button"
                      className="pending-remove-btn"
                      aria-label={`移除 ${file.name}`}
                      onClick={() => removePendingFile(idx)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="upload-fields-grid">
              <label className="upload-field">
                <span className="upload-field-label">拍摄区域分类</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="upload-input"
                >
                  {PHOTO_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="upload-field">
                <span className="upload-field-label">拍摄点位 / 楼栋楼层（选填）</span>
                <input
                  type="text"
                  value={locationNote}
                  onChange={(e) => setLocationNote(e.target.value)}
                  placeholder="例如：1栋6单元26F阳台朝南 / 东侧归航路校门口"
                  className="upload-input"
                />
              </label>
            </div>

            <div className="upload-fields-grid">
              <label className="upload-field">
                <span className="upload-field-label">需优化的模型细节说明（选填）</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="例如：此处围墙材质为浅米色石材、连廊下方有绿植花箱等"
                  className="upload-input"
                />
              </label>

              <label className="upload-field">
                <span className="upload-field-label">投稿署名（选填）</span>
                <input
                  type="text"
                  value={contributor}
                  onChange={(e) => setContributor(e.target.value)}
                  placeholder="例如：6单元准业主"
                  className="upload-input"
                />
              </label>
            </div>

            <div className="upload-submit-row">
              <span className="upload-privacy-note">
                <Camera size={13.5} strokeWidth={1.8} />
                <span>原图将保留完整分辨率存入后台，方便直接提取用于三维贴图与地形校准</span>
              </span>
              <button
                type="submit"
                disabled={submitting || selectedFiles.length === 0}
                className="primary-action-btn upload-submit-btn"
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="spin-icon" />
                    <span>正在上传原图...</span>
                  </>
                ) : (
                  <>
                    <Upload size={15} strokeWidth={1.9} />
                    <span>提交实景照片（{selectedFiles.length} 张）</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="backend-gallery-wrap">
            <div className="backend-toolbar">
              <div className="backend-storage-badge">
                <FolderOpen size={14} strokeWidth={1.8} />
                <span>
                  后台存储位置：
                  <code className="mono-num">
                    {storageMeta.gcsBucket || storageMeta.localDir}
                  </code>
                </span>
              </div>
              <div className="backend-toolbar-actions">
                <a
                  href="/api/uploads/export.json"
                  download="shentie-xifu-user-photos-manifest.json"
                  className="hud-pill"
                >
                  <FileJson size={13.5} strokeWidth={1.8} />
                  <span>导出后台清单 JSON</span>
                </a>
                <button
                  type="button"
                  className="hud-pill hud-pill-active"
                  onClick={() => setActiveTab('submit')}
                >
                  <ImagePlus size={13.5} strokeWidth={1.8} />
                  <span>继续上传照片</span>
                </button>
              </div>
            </div>

            {loadingList ? (
              <div className="backend-empty-state">
                <Loader2 size={20} className="spin-icon" />
                <p>正在同步后台实景图库...</p>
              </div>
            ) : items.length === 0 ? (
              <div className="backend-empty-state">
                <ImagePlus size={24} strokeWidth={1.7} />
                <p>后台暂未收到用户上传的实景照片</p>
                <span>切换到「上传现场实景图」即可提交第一张现场实拍照片</span>
              </div>
            ) : (
              <div className="backend-photo-grid">
                {items.map((item) => (
                  <article key={item.id} className="backend-photo-card">
                    <div
                      className="backend-photo-img-wrap"
                      onClick={() =>
                        onOpenLightbox({
                          src: item.url,
                          title: `${item.category}${item.locationNote ? ` · ${item.locationNote}` : ''}`,
                          note: `${item.description || '业主现场实景投稿'}（投稿人：${item.contributor} · ${formatTime(
                            item.uploadedAt
                          )}）`,
                        })
                      }
                    >
                      <img
                        src={item.url}
                        alt={item.locationNote || item.category}
                        loading="lazy"
                        className="gallery-img"
                      />
                      <span className="backend-cat-chip">{item.category}</span>
                    </div>
                    <div className="backend-photo-body">
                      {item.locationNote && (
                        <div className="backend-loc-row">
                          <MapPin size={12.5} strokeWidth={1.8} />
                          <strong>{item.locationNote}</strong>
                        </div>
                      )}
                      <p className="backend-desc">
                        {item.description || '未填写补充说明（点击图片可查看高清原图）'}
                      </p>
                      <div className="backend-meta-footer">
                        <span className="mono-num">
                          {item.contributor} · {formatTime(item.uploadedAt)} · {formatSize(item.sizeBytes)}
                        </span>
                        <div className="backend-card-btns">
                          <a
                            href={item.url}
                            download={item.originalName || item.filename}
                            className="icon-mini-btn"
                            title="下载高清原图"
                          >
                            <Download size={13.5} />
                          </a>
                          <button
                            type="button"
                            className="icon-mini-btn icon-mini-btn-danger"
                            title="从后台移除此记录"
                            onClick={() => handleDeleteRecord(item.id)}
                          >
                            <Trash2 size={13.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
