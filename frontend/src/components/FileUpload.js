import React, { useState } from 'react';
import { Upload, File, Loader2, CheckCircle, AlertCircle, Brain, BookOpen } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

const FileUpload = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [knowledgePoints, setKnowledgePoints] = useState([]);
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Check file size (16MB limit)
      if (selectedFile.size > 16 * 1024 * 1024) {
        toast.error('File size cannot exceed 16MB');
        return;
      }
      
      // Check file type
      const allowedTypes = ['txt', 'md', 'pdf', 'doc', 'docx'];
      const fileExtension = selectedFile.name.split('.').pop().toLowerCase();
      if (!allowedTypes.includes(fileExtension)) {
        toast.error('Supported file types: txt, md, pdf, doc, docx');
        return;
      }
      
      setFile(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('/api/upload-file', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setUploadedFile(response.data);
      toast.success('File uploaded successfully!');
      setFile(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'File upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleProcessFile = async () => {
    if (!uploadedFile) return;

    setProcessing(true);
    try {
      const response = await axios.post('/api/process-file', {
        file_id: uploadedFile.file_id
      });

      setChunks(response.data.chunks);
      toast.success(`File processing completed! Divided into ${response.data.total_chunks} text chunks`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'File processing failed');
    } finally {
      setProcessing(false);
    }
  };

  const handleExtractKnowledge = async (chunk) => {
    setExtracting(true);
    setCurrentChunkIndex(chunk.chunk_index);

    try {
      const response = await axios.post('/api/extract-knowledge', {
        chunk_content: chunk.content,
        chunk_id: chunk.chunk_id,
        chapter_title: `Part ${chunk.chunk_index + 1}`,
        page_range: [chunk.chunk_index + 1, chunk.chunk_index + 1]
      });

      if (response.data.success) {
        const newKnowledgeData = response.data.data;
        setKnowledgePoints(prev => [...prev, newKnowledgeData]);
        toast.success(`Knowledge extraction completed for chunk ${chunk.chunk_index + 1}!`);
      } else {
        toast.error('Knowledge extraction failed');
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Knowledge extraction failed');
    } finally {
      setExtracting(false);
      setCurrentChunkIndex(-1);
    }
  };

  const handleExtractAllKnowledge = async () => {
    if (chunks.length === 0) return;

    setExtracting(true);
    const allKnowledgePoints = [];

    for (let i = 0; i < chunks.length; i++) {
      setCurrentChunkIndex(i);
      const chunk = chunks[i];

      try {
        const response = await axios.post('/api/extract-knowledge', {
          chunk_content: chunk.content,
          chunk_id: chunk.chunk_id,
          chapter_title: `Part ${chunk.chunk_index + 1}`,
          page_range: [chunk.chunk_index + 1, chunk.chunk_index + 1]
        });

        if (response.data.success) {
          allKnowledgePoints.push(response.data.data);
        }
        
        // Add delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Failed to extract knowledge points for chunk ${i + 1}:`, error);
      }
    }

    setKnowledgePoints(allKnowledgePoints);
    setExtracting(false);
    setCurrentChunkIndex(-1);
    toast.success(`Batch extraction completed! Extracted knowledge points from ${allKnowledgePoints.length} text chunks`);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="card">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-secondary-800 mb-2">
            File Knowledge Extraction
          </h1>
          <p className="text-secondary-600">
            Upload study materials and automatically extract key knowledge points for review
          </p>
        </div>
      </div>

      {/* File Upload Section */}
      <div className="card">
        <div className="p-6">
          <h2 className="text-lg font-semibold text-secondary-800 mb-4">
            Upload File
          </h2>
          
          <div className="border-2 border-dashed border-secondary-300 rounded-lg p-8 text-center">
            <Upload className="w-12 h-12 text-secondary-400 mx-auto mb-4" />
            
            {!file ? (
              <>
                <p className="text-secondary-600 mb-4">
                  Select file to process (Supported: txt, md, pdf, doc, docx)
                </p>
                <input
                  type="file"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="file-upload"
                  accept=".txt,.md,.pdf,.doc,.docx"
                />
                <label
                  htmlFor="file-upload"
                  className="btn-primary cursor-pointer inline-flex items-center space-x-2"
                >
                  <File className="w-4 h-4" />
                  <span>Select File</span>
                </label>
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-center space-x-2">
                  <File className="w-5 h-5 text-primary-500" />
                  <span className="font-medium">{file.name}</span>
                  <span className="text-sm text-secondary-500">
                    ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                
                <div className="flex space-x-2 justify-center">
                  <button
                    onClick={handleUpload}
                    disabled={uploading}
                    className="btn-primary flex items-center space-x-2"
                  >
                    {uploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                  </button>
                  
                  <button
                    onClick={() => setFile(null)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Uploaded File Info */}
      {uploadedFile && (
        <div className="card">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-secondary-800">
                Uploaded File
              </h2>
              <CheckCircle className="w-5 h-5 text-green-500" />
            </div>
            
            <div className="bg-secondary-50 p-4 rounded-lg mb-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Filename:</span> {uploadedFile.filename}
                </div>
                <div>
                  <span className="font-medium">File Size:</span> {uploadedFile.file_size} characters
                </div>
                {uploadedFile.detected_encoding && (
                  <div>
                    <span className="font-medium">Encoding:</span> {uploadedFile.detected_encoding}
                  </div>
                )}
              </div>
              
              <div className="mt-3">
                <span className="font-medium">Content Preview:</span>
                <p className="text-secondary-600 mt-1 text-sm leading-relaxed">
                  {uploadedFile.content_preview}
                </p>
              </div>
            </div>
            
            <button
              onClick={handleProcessFile}
              disabled={processing}
              className="btn-primary flex items-center space-x-2"
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Brain className="w-4 h-4" />
              )}
              <span>{processing ? 'Processing...' : 'Start Processing File'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Chunks Section */}
      {chunks.length > 0 && (
        <div className="card">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-secondary-800">
                Text Chunks ({chunks.length} chunks)
              </h2>
              <button
                onClick={handleExtractAllKnowledge}
                disabled={extracting}
                className="btn-primary flex items-center space-x-2"
              >
                {extracting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Brain className="w-4 h-4" />
                )}
                <span>{extracting ? 'Batch Extracting...' : 'Batch Extract Knowledge Points'}</span>
              </button>
            </div>
            
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {chunks.map((chunk, index) => (
                <div key={chunk.chunk_id} className="border border-secondary-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-secondary-800">
                      Text Chunk {index + 1}
                    </span>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-secondary-500">
                        {chunk.word_count} characters
                      </span>
                      {currentChunkIndex === index && extracting ? (
                        <Loader2 className="w-4 h-4 animate-spin text-primary-500" />
                      ) : (
                        <button
                          onClick={() => handleExtractKnowledge(chunk)}
                          disabled={extracting}
                          className="btn-secondary text-sm py-1 px-3"
                        >
                          Extract Knowledge Points
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-secondary-600 text-sm leading-relaxed">
                    {chunk.content.substring(0, 200)}...
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Knowledge Points Section */}
      {knowledgePoints.length > 0 && (
        <div className="card">
          <div className="p-6">
            <h2 className="text-lg font-semibold text-secondary-800 mb-4">
              Extracted Knowledge Points ({knowledgePoints.reduce((acc, kp) => acc + kp.knowledge_points.length, 0)} points)
            </h2>
            
            <div className="space-y-6">
              {knowledgePoints.map((chunkData, chunkIndex) => (
                <div key={chunkData.chunk_id}>
                  {chunkData.knowledge_points.length > 0 && (
                    <>
                      <h3 className="font-medium text-secondary-700 mb-3">
                        {chunkData.chapter_title} - Page {chunkData.page_range[0]}
                      </h3>
                      
                      <div className="grid gap-4">
                        {chunkData.knowledge_points.map((kp, kpIndex) => (
                          <div key={kpIndex} className="bg-secondary-50 p-4 rounded-lg">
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
                            
                            <div className="space-y-3 text-sm">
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
                              
                              {kp.citations.length > 0 && (
                                <div>
                                  <span className="font-medium text-secondary-700">Citations:</span>
                                  <div className="text-secondary-600 ml-4">
                                    {kp.citations.map((citation, cIndex) => (
                                      <div key={cIndex} className="text-xs bg-white p-2 rounded border">
                                        <span className="font-medium">{citation.source}</span>
                                        {citation.pages && (
                                          <span className="text-secondary-500"> (Pages {citation.pages[0]}-{citation.pages[1]})</span>
                                        )}
                                        <div className="italic">"{citation.evidence_snippet}"</div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUpload;
