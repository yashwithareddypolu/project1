import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  File,
  FileText,
  Image,
  Video,
  Archive,
  Upload,
  Download,
  Trash2,
  Search,
  X,
  Loader2
} from 'lucide-react';
import { supabase, SharedFile } from '@/lib/supabase';
import { useAuthStore, useNotificationStore } from '@/store';
import { format } from 'date-fns';

const getFileIcon = (mimeType: string) => {
  if (mimeType.startsWith('image/')) return Image;
  if (mimeType.startsWith('video/')) return Video;
  if (mimeType.includes('pdf') || mimeType.includes('document')) return FileText;
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('archive')) return Archive;
  return File;
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

export function SharedFilesPage() {
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { user } = useAuthStore();
  const { addNotification } = useNotificationStore();

  useEffect(() => {
    fetchFiles();
  }, [user]);

  const fetchFiles = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('files')
        .select('*, profile:profiles(*)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFiles(data || []);
    } catch (error) {
      addNotification('error', 'Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (fileList: FileList) => {
    if (!user) return;

    const file = fileList[0];
    if (!file) return;

    // Check file size (max 50MB)
    if (file.size > 50 * 1024 * 1024) {
      addNotification('error', 'File size exceeds 50MB limit');
      return;
    }

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from('meeting-files')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('meeting-files')
        .getPublicUrl(fileName);

      const { error: insertError } = await supabase
        .from('files')
        .insert({
          uploaded_by: user.id,
          filename: fileName,
          original_name: file.name,
          mime_type: file.type,
          size: file.size,
          url: publicUrl,
          meeting_id: 'general'
        });

      if (insertError) throw insertError;

      addNotification('success', 'File uploaded successfully');
      fetchFiles();
    } catch (error) {
      addNotification('error', 'Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDelete = async (file: SharedFile) => {
    try {
      await supabase.storage.from('meeting-files').remove([file.filename]);
      await supabase.from('files').delete().eq('id', file.id);
      addNotification('success', 'File deleted');
      fetchFiles();
    } catch {
      addNotification('error', 'Failed to delete file');
    }
  };

  const filteredFiles = files.filter(
    (file) =>
      file.original_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      file.mime_type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-secondary-900 dark:text-white">Shared Files</h1>
          <p className="text-secondary-500 dark:text-secondary-400 mt-1">
            Manage your uploaded files
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="btn-primary flex items-center gap-2"
        >
          <Upload className="w-5 h-5" />
          Upload File
        </button>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-card p-4"
      >
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files..."
            className="w-full pl-11 pr-10 py-2 bg-secondary-100 dark:bg-secondary-800 rounded-lg text-secondary-900 dark:text-white placeholder:text-secondary-400 focus:ring-2 focus:ring-primary-500 outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-400 hover:text-secondary-600"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </motion.div>

      {/* Upload Area */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`glass-card p-8 border-2 border-dashed transition-colors ${
          dragActive
            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
            : 'border-secondary-300 dark:border-secondary-700'
        }`}
      >
        <div className="text-center">
          {uploading ? (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-12 h-12 text-primary-500 animate-spin" />
              <p className="text-secondary-600 dark:text-secondary-400">Uploading...</p>
            </div>
          ) : (
            <>
              <Upload className="w-12 h-12 mx-auto text-secondary-400 mb-4" />
              <p className="text-secondary-600 dark:text-secondary-400 mb-2">
                Drag and drop files here, or click to browse
              </p>
              <p className="text-sm text-secondary-500 dark:text-secondary-500">
                PDF, DOCX, Images, Videos, ZIP (max 50MB)
              </p>
            </>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
          className="hidden"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.mp4,.mov,.zip"
        />
      </motion.div>

      {/* Files List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        </div>
      ) : filteredFiles.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="glass-card p-12 text-center"
        >
          <File className="w-16 h-16 mx-auto text-secondary-400 mb-4" />
          <p className="text-secondary-600 dark:text-secondary-400">No files found</p>
          <p className="text-sm text-secondary-500 mt-1">
            Upload your first file to get started
          </p>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {filteredFiles.map((file, index) => {
            const Icon = getFileIcon(file.mime_type);

            return (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="glass-card p-4 flex items-center gap-4 group hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-colors"
              >
                <div className="p-3 rounded-xl bg-secondary-100 dark:bg-secondary-800">
                  <Icon className="w-6 h-6 text-secondary-600 dark:text-secondary-400" />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-medium text-secondary-900 dark:text-white truncate">
                    {file.original_name}
                  </p>
                  <div className="flex items-center gap-3 text-sm text-secondary-500 dark:text-secondary-400">
                    <span>{formatFileSize(file.size)}</span>
                    <span className="hidden sm:inline">•</span>
                    <span className="hidden sm:inline">
                      {format(new Date(file.created_at), 'MMM d, yyyy')}
                    </span>
                    {file.profile?.display_name && (
                      <>
                        <span className="hidden sm:inline">•</span>
                        <span className="hidden sm:inline">{file.profile.display_name}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a
                    href={file.url}
                    download={file.original_name}
                    className="p-2 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-700 text-secondary-600 dark:text-secondary-400"
                  >
                    <Download className="w-5 h-5" />
                  </a>
                  <button
                    onClick={() => handleDelete(file)}
                    className="p-2 rounded-lg hover:bg-error-100 dark:hover:bg-error-900/30 text-secondary-400 hover:text-error-500"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
