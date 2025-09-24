import React, { useState, useEffect } from 'react';
import { FileText, Calendar, Clock, Brain, Target, Trash2, Eye, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

const History = () => {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [knowledgePoints, setKnowledgePoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingKnowledge, setLoadingKnowledge] = useState(false);
  const [stats, setStats] = useState({});

  useEffect(() => {
    fetchFiles();
    fetchStats();
  }, []);

  const fetchFiles = async () => {
    try {
      const response = await axios.get('/api/files');
      if (response.data.success) {
        setFiles(response.data.files);
      }
    } catch (error) {
      toast.error('Failed to fetch file list');
      console.error('Failed to fetch files:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get('/api/stats');
      if (response.data.success) {
        setStats(response.data.stats);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const fetchKnowledgePoints = async (fileId) => {
    setLoadingKnowledge(true);
    try {
      const response = await axios.get(`/api/files/${fileId}/knowledge-points`);
      if (response.data.success) {
        setKnowledgePoints(response.data.knowledge_points);
        setSelectedFile(response.data.file_info);
      }
    } catch (error) {
      toast.error('Failed to fetch knowledge points');
      console.error('Failed to fetch knowledge points:', error);
    } finally {
      setLoadingKnowledge(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('zh-CN');
  };

  const formatFileSize = (size) => {
    if (size < 1024) return `${size} characters`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  const exportKnowledgePoints = (fileInfo, knowledgePoints) => {
    const exportData = {
      file_info: fileInfo,
      knowledge_points: knowledgePoints,
      exported_at: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `knowledge_points_${fileInfo.filename}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast.success('Knowledge points exported successfully');
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto flex items-center justify-center h-64">
        <div className="text-center">
          <Clock className="w-8 h-8 animate-spin text-primary-500 mx-auto mb-2" />
          <p className="text-secondary-600">Loading history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="card">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-secondary-800 mb-2">
            Learning History
          </h1>
          <p className="text-secondary-600">
            View your file processing history and extracted knowledge points
          </p>
        </div>
      </div>

      {/* Stats Overview */}
      {Object.keys(stats).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card">
            <div className="p-4">
              <div className="flex items-center space-x-3">
                <FileText className="w-8 h-8 text-blue-500" />
                <div>
                  <p className="text-2xl font-bold text-secondary-800">{stats.total_files}</p>
                  <p className="text-sm text-secondary-600">Total Files</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="card">
            <div className="p-4">
              <div className="flex items-center space-x-3">
                <Brain className="w-8 h-8 text-purple-500" />
                <div>
                  <p className="text-2xl font-bold text-secondary-800">{stats.total_knowledge_points}</p>
                  <p className="text-sm text-secondary-600">Total Knowledge Points</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="card">
            <div className="p-4">
              <div className="flex items-center space-x-3">
                <Target className="w-8 h-8 text-green-500" />
                <div>
                  <p className="text-2xl font-bold text-secondary-800">{stats.avg_knowledge_points_per_file}</p>
                  <p className="text-sm text-secondary-600">Avg Points/File</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="card">
            <div className="p-4">
              <div className="flex items-center space-x-3">
                <Calendar className="w-8 h-8 text-orange-500" />
                <div>
                  <p className="text-2xl font-bold text-secondary-800">{stats.recent_knowledge_points}</p>
                  <p className="text-sm text-secondary-600">This Week</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Files List */}
        <div className="lg:col-span-1 card">
          <div className="p-6">
            <h2 className="text-lg font-semibold text-secondary-800 mb-4">
              File List ({files.length})
            </h2>
            
            {files.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 text-secondary-400 mx-auto mb-3" />
                <p className="text-secondary-500">No file records</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {files.map((file) => (
                  <div
                    key={file.file_id}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors hover:bg-secondary-50 ${
                      selectedFile?.file_id === file.file_id ? 'border-primary-500 bg-primary-50' : 'border-secondary-200'
                    }`}
                    onClick={() => fetchKnowledgePoints(file.file_id)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-secondary-800 truncate">
                          {file.filename}
                        </h3>
                        <div className="mt-1 text-xs text-secondary-500 space-y-1">
                          <div className="flex items-center space-x-4">
                            <span>{formatFileSize(file.file_size)}</span>
                            <span>{file.detected_encoding}</span>
                          </div>
                          <div>{formatDate(file.upload_time)}</div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end space-y-1">
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                          {file.total_chunks} chunks
                        </span>
                        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                          {file.knowledge_points_count} points
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Knowledge Points Display */}
        <div className="lg:col-span-2 card">
          <div className="p-6">
            {!selectedFile ? (
              <div className="text-center py-12">
                <Eye className="w-12 h-12 text-secondary-400 mx-auto mb-3" />
                <p className="text-secondary-500">Select a file to view its knowledge points</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-secondary-800">
                      Knowledge Points for {selectedFile.filename}
                    </h2>
                    <p className="text-sm text-secondary-600">
                      Upload time: {formatDate(selectedFile.upload_time)} • {knowledgePoints.length} knowledge points
                    </p>
                  </div>
                  
                  {knowledgePoints.length > 0 && (
                    <button
                      onClick={() => exportKnowledgePoints(selectedFile, knowledgePoints)}
                      className="btn-secondary flex items-center space-x-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>Export</span>
                    </button>
                  )}
                </div>

                {loadingKnowledge ? (
                  <div className="text-center py-8">
                    <Clock className="w-8 h-8 animate-spin text-primary-500 mx-auto mb-2" />
                    <p className="text-secondary-600">Loading knowledge points...</p>
                  </div>
                ) : knowledgePoints.length === 0 ? (
                  <div className="text-center py-8">
                    <Brain className="w-12 h-12 text-secondary-400 mx-auto mb-3" />
                    <p className="text-secondary-500">No knowledge points for this file</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-96 overflow-y-auto">
                    {knowledgePoints.map((kp, index) => (
                      <div key={kp.id} className="bg-secondary-50 p-4 rounded-lg">
                        <div className="flex items-start justify-between mb-3">
                          <h4 className="font-semibold text-secondary-800">{kp.title}</h4>
                          <div className="flex space-x-1">
                            {kp.tags.map((tag, tagIndex) => (
                              <span
                                key={tagIndex}
                                className="px-2 py-1 bg-primary-100 text-primary-700 text-xs rounded-full"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                        
                        <div className="space-y-2 text-sm">
                          <div>
                            <span className="font-medium text-secondary-700">Definition:</span>
                            <span className="text-secondary-600">{kp.definition}</span>
                          </div>
                          
                          {kp.principle && (
                            <div>
                              <span className="font-medium text-secondary-700">Principle:</span>
                              <div className="text-secondary-600 whitespace-pre-line">{kp.principle}</div>
                            </div>
                          )}
                          
                          {kp.examples.length > 0 && (
                            <div>
                              <span className="font-medium text-secondary-700">Examples:</span>
                              <ul className="list-disc list-inside text-secondary-600 ml-4">
                                {kp.examples.map((example, exIndex) => (
                                  <li key={exIndex}>{example}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {kp.common_pitfalls.length > 0 && (
                            <div>
                              <span className="font-medium text-secondary-700">Common Pitfalls:</span>
                              <ul className="list-disc list-inside text-red-600 ml-4">
                                {kp.common_pitfalls.map((pitfall, pfIndex) => (
                                  <li key={pfIndex}>{pitfall}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          <div className="text-xs text-secondary-500 pt-2 border-t border-secondary-200">
                            Extraction time: {formatDate(kp.extraction_time)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default History;
