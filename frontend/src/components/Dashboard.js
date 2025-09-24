import React, { useState, useEffect } from 'react';
import { TrendingUp, MessageSquare, BookOpen, Zap, Clock, CheckCircle, Brain, Target, FileText, Upload } from 'lucide-react';
import axios from 'axios';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalQuestions: 156,
    studySessions: 42,
    topicsStudied: 15,
    filesProcessed: 0,
    knowledgePointsExtracted: 0,
    avgResponseTime: 1.2,
    loading: true
  });

  useEffect(() => {
    fetchRealStats();
  }, []);

  const fetchRealStats = async () => {
    try {
      const response = await axios.get('/api/stats');
      if (response.data.success) {
        const realStats = response.data.stats;
        setStats(prev => ({
          ...prev,
          filesProcessed: realStats.total_files,
          knowledgePointsExtracted: realStats.total_knowledge_points,
          loading: false
        }));
      }
    } catch (error) {
      console.error('Failed to fetch real stats:', error);
      setStats(prev => ({ ...prev, loading: false }));
    }
  };

  const [recentActivity] = useState([
    { id: 1, type: 'extraction', message: 'Extracted 15 knowledge points from calculus textbook', time: '2 minutes ago' },
    { id: 2, type: 'quiz', message: 'Completed quiz on physics mechanics', time: '1 hour ago' },
    { id: 3, type: 'upload', message: 'Uploaded and processed history chapter document', time: '2 hours ago' },
    { id: 4, type: 'study', message: 'Asked AI about programming algorithms', time: '3 hours ago' },
  ]);

  const [chartData] = useState([
    { name: 'Mon', questions: 120, studyTime: 98 },
    { name: 'Tue', questions: 150, studyTime: 142 },
    { name: 'Wed', questions: 180, studyTime: 165 },
    { name: 'Thu', questions: 220, studyTime: 200 },
    { name: 'Fri', questions: 280, studyTime: 258 },
    { name: 'Sat', questions: 190, studyTime: 175 },
    { name: 'Sun', questions: 160, studyTime: 145 },
  ]);

  const StatCard = ({ icon: Icon, title, value, trend, color = 'primary' }) => (
    <div className="card">
      <div className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-secondary-600">{title}</p>
            <p className="text-2xl font-bold text-secondary-900">{value}</p>
            {trend && (
              <div className="flex items-center mt-1">
                <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
                <span className="text-sm text-green-600">{trend}</span>
              </div>
            )}
          </div>
          <div className={`w-12 h-12 bg-${color}-100 rounded-lg flex items-center justify-center`}>
            <Icon className={`w-6 h-6 text-${color}-600`} />
          </div>
        </div>
      </div>
    </div>
  );

  const ActivityItem = ({ activity }) => {
    const getIcon = (type) => {
      switch (type) {
        case 'study':
          return <BookOpen className="w-4 h-4 text-blue-500" />;
        case 'quiz':
          return <Target className="w-4 h-4 text-green-500" />;
        case 'practice':
          return <Brain className="w-4 h-4 text-purple-500" />;
        case 'extraction':
          return <Brain className="w-4 h-4 text-purple-600" />;
        case 'upload':
          return <Upload className="w-4 h-4 text-indigo-500" />;
        default:
          return <Zap className="w-4 h-4 text-orange-500" />;
      }
    };

    return (
      <div className="flex items-center space-x-3 p-3 hover:bg-secondary-50 rounded-lg transition-colors">
        <div className="flex-shrink-0">
          {getIcon(activity.type)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-secondary-900">{activity.message}</p>
          <p className="text-xs text-secondary-500">{activity.time}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="card">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-secondary-800 mb-2">
            Study Dashboard
          </h1>
          <p className="text-secondary-600">
            Track your learning progress, study sessions, and academic performance
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          icon={MessageSquare}
          title="Questions Asked"
          value={stats.totalQuestions}
          trend="+12% this week"
          color="primary"
        />
        <StatCard
          icon={BookOpen}
          title="Study Sessions"
          value={stats.studySessions}
          trend="+3 this week"
          color="green"
        />
        <StatCard
          icon={FileText}
          title="Files Processed"
          value={stats.loading ? '...' : stats.filesProcessed}
          trend={stats.loading ? '...' : `${stats.filesProcessed} total files`}
          color="indigo"
        />
        <StatCard
          icon={Brain}
          title="Knowledge Points"
          value={stats.loading ? '...' : stats.knowledgePointsExtracted}
          trend={stats.loading ? '...' : `${stats.knowledgePointsExtracted} total extracted`}
          color="purple"
        />
      </div>

      {/* Additional Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        <StatCard
          icon={Target}
          title="Topics Studied"
          value={stats.topicsStudied}
          trend="+2 new topics"
          color="green"
        />
        <StatCard
          icon={Clock}
          title="Avg Response Time"
          value={`${stats.avgResponseTime}s`}
          trend="-0.3s optimized"
          color="blue"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Usage Chart */}
        <div className="lg:col-span-2 card">
          <div className="p-6">
            <h2 className="text-lg font-semibold text-secondary-800 mb-4">
              Study Activity Trends
            </h2>
            
            {/* Simple Bar Chart */}
            <div className="space-y-4">
              {chartData.map((day, index) => (
                <div key={index} className="flex items-center space-x-4">
                  <div className="w-12 text-sm text-secondary-600">
                    {day.name}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 bg-secondary-200 rounded-full h-2">
                        <div
                          className="bg-primary-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${(day.questions / 300) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm text-secondary-600 w-8">
                        {day.questions}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="flex items-center space-x-6 mt-6 pt-4 border-t border-secondary-200">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-primary-500 rounded-full" />
                <span className="text-sm text-secondary-600">Questions Asked</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded-full" />
                <span className="text-sm text-secondary-600">Study Time (mins)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="p-6">
            <h2 className="text-lg font-semibold text-secondary-800 mb-4">
              Recent Study Activity
            </h2>
            
            <div className="space-y-1">
              {recentActivity.map((activity) => (
                <ActivityItem key={activity.id} activity={activity} />
              ))}
            </div>
            
            <button className="w-full mt-4 text-sm text-primary-600 hover:text-primary-800 font-medium">
              View All Activity
            </button>
          </div>
        </div>
      </div>

      {/* Model Performance */}
      <div className="card">
        <div className="p-6">
          <h2 className="text-lg font-semibold text-secondary-800 mb-4">
            Learning Performance
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 bg-secondary-50 rounded-lg">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Target className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="font-medium text-secondary-800">Mathematics</h3>
              <p className="text-sm text-secondary-600 mt-1">95% Understanding</p>
              <p className="text-xs text-secondary-500">25 questions answered</p>
            </div>
            
            <div className="text-center p-4 bg-secondary-50 rounded-lg">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Brain className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="font-medium text-secondary-800">Science</h3>
              <p className="text-sm text-secondary-600 mt-1">88% Understanding</p>
              <p className="text-xs text-secondary-500">18 questions answered</p>
            </div>
            
            <div className="text-center p-4 bg-secondary-50 rounded-lg">
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="font-medium text-secondary-800">History</h3>
              <p className="text-sm text-secondary-600 mt-1">92% Understanding</p>
              <p className="text-xs text-secondary-500">12 questions answered</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
