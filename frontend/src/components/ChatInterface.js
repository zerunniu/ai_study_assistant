import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, Copy, ThumbsUp, ThumbsDown, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

const ChatInterface = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState('gpt-4');
  const [models, setModels] = useState(['gpt-4', 'gpt-3.5-turbo', 'gpt-5']);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    fetchModels();
  }, []);

  const fetchModels = async () => {
    try {
      const response = await axios.get('/api/models');
      setModels(response.data.models);
    } catch (error) {
      console.error('Failed to fetch models:', error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input, timestamp: new Date() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    const currentInput = input;
    setInput('');
    setLoading(true);

    // Create placeholder for streaming response
    const botMessageId = Date.now();
    const initialBotMessage = {
      id: botMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      usage: null,
      streaming: true,
      thinking: true  // Initially in thinking state
    };
    setMessages(prev => [...prev, initialBotMessage]);

    try {
      // Prepare conversation history with smart token management
      const conversationHistory = prepareConversationHistory(updatedMessages, selectedModel);

      // Use streaming endpoint
      const response = await fetch('/api/chat-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: currentInput,
          model: selectedModel,
          conversation_history: conversationHistory
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const jsonStr = line.slice(6).trim();
              if (!jsonStr) continue;
              
              const data = JSON.parse(jsonStr);
              
              if (data.type === 'char') {
                // Add character immediately for true typewriter effect
                fullContent += data.char;
                
                setMessages(prev => prev.map(msg => 
                  msg.id === botMessageId 
                    ? { ...msg, content: fullContent, thinking: false } // Stop thinking when first char arrives
                    : msg
                ));
                
                // Small delay for typewriter effect
                await new Promise(resolve => setTimeout(resolve, 20));
                
              } else if (data.type === 'usage') {
                // Update usage info
                setMessages(prev => prev.map(msg => 
                  msg.id === botMessageId 
                    ? { ...msg, usage: data.usage }
                    : msg
                ));
                
              } else if (data.type === 'done') {
                // Mark streaming as complete
                setMessages(prev => prev.map(msg => 
                  msg.id === botMessageId 
                    ? { ...msg, streaming: false, thinking: false }
                    : msg
                ));
                
              } else if (data.type === 'error') {
                throw new Error(data.error);
              }
              
            } catch (parseError) {
              // Silently handle parsing errors
            }
          }
        }
      }
    } catch (error) {
      toast.error(error.message || 'Failed to send message');
      // Remove the failed message or clear thinking state
      setMessages(prev => prev.filter(msg => msg.id !== botMessageId));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  const clearConversation = () => {
    setMessages([]);
    toast.success('Conversation cleared');
  };

  // Estimate token count (rough approximation: 1 token ≈ 4 characters)
  const estimateTokens = (text) => {
    return Math.ceil(text.length / 4);
  };

  // Prepare conversation history with intelligent token management
  const prepareConversationHistory = (messages, model) => {
    // Define token limits per model
    const tokenLimits = {
      'gpt-5': 8000,      // Conservative limit for context
      'gpt-4': 6000,      // Leave room for response
      'gpt-3.5-turbo': 3000
    };
    
    const maxTokens = tokenLimits[model] || 3000;
    let totalTokens = 0;
    const history = [];
    
    // Start from the most recent messages and work backwards
    // Exclude the last message as it's the current user input
    const messagesToProcess = messages.slice(0, -1).reverse();
    
    for (const msg of messagesToProcess) {
      const messageTokens = estimateTokens(msg.content);
      
      // Always include at least the last 2 messages (1 user + 1 assistant)
      if (totalTokens + messageTokens <= maxTokens || history.length < 2) {
        history.unshift({
          role: msg.role,
          content: msg.content
        });
        totalTokens += messageTokens;
      } else {
        break; // Stop if adding this message would exceed token limit
      }
    }
    
    return history;
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="card mb-6">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-secondary-800 mb-2">
            AI Study Assistant
          </h1>
          <p className="text-secondary-600 mb-4">
            Your personal AI tutor for study assistance, Q&A, and learning support
          </p>
          
          {/* Model Selection and Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <label className="text-sm font-medium text-secondary-700">
                Select Model:
              </label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="input-field max-w-xs"
              >
                {models.map(model => (
                  <option key={model} value={model}>{model}</option>
                ))}
              </select>
            </div>
            
            <div className="flex items-center space-x-4">
              {messages.length > 0 && (
                <div className="text-sm text-secondary-600">
                  Messages: {messages.length} | 
                  Tokens: ~{messages.reduce((total, msg) => total + estimateTokens(msg.content), 0)}
                </div>
              )}
              
              {messages.length > 0 && (
                <button
                  onClick={clearConversation}
                  className="btn-secondary flex items-center space-x-2"
                  title="Clear conversation"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear Chat</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chat Messages */}
      <div className="card mb-6">
        <div className="h-96 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <Bot className="w-12 h-12 text-secondary-400 mx-auto mb-4" />
              <p className="text-secondary-500">Ask me any study-related questions or need help with your learning!</p>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={index}
                className={`flex items-start space-x-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {message.role === 'assistant' && (
                  <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}
                
                <div
                  className={`max-w-2xl p-4 rounded-lg ${
                    message.role === 'user'
                      ? 'bg-primary-500 text-white'
                      : 'bg-secondary-100 text-secondary-800'
                  }`}
                >
                  <p className="whitespace-pre-wrap">
                    {message.thinking ? (
                      <span className="flex items-center text-secondary-500 italic">
                        <span className="flex space-x-1 mr-2">
                          <div className="w-2 h-2 bg-secondary-400 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                          <div className="w-2 h-2 bg-secondary-400 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                          <div className="w-2 h-2 bg-secondary-400 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                        </span>
                        AI is thinking...
                      </span>
                    ) : (
                      <>
                        {message.content}
                        {message.streaming && (
                          <span className="inline-block w-2 h-4 bg-primary-500 ml-1 animate-pulse" />
                        )}
                      </>
                    )}
                  </p>
                  
                  {message.role === 'assistant' && !message.thinking && (
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-secondary-200">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => copyToClipboard(message.content)}
                          className="p-1 hover:bg-secondary-200 rounded transition-colors"
                          title="Copy"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          className="p-1 hover:bg-secondary-200 rounded transition-colors"
                          title="Like"
                        >
                          <ThumbsUp className="w-4 h-4" />
                        </button>
                        <button
                          className="p-1 hover:bg-secondary-200 rounded transition-colors"
                          title="Dislike"
                        >
                          <ThumbsDown className="w-4 h-4" />
                        </button>
                      </div>
                      
                      {message.usage && (
                        <div className="text-xs text-secondary-500">
                          Token: {message.usage.total_tokens}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                {message.role === 'user' && (
                  <div className="w-8 h-8 bg-secondary-400 rounded-full flex items-center justify-center">
                    <User className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))
          )}
          
          {loading && !messages.some(msg => msg.streaming) && (
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-secondary-100 p-4 rounded-lg">
                <div className="flex items-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-secondary-600">AI is thinking...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="card">
        <div className="p-6">
          <div className="flex space-x-4">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask me about any topic you're studying..."
              className="input-field flex-1 resize-none"
              rows="3"
              disabled={loading}
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="btn-primary px-6 flex items-center space-x-2 self-end disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;
