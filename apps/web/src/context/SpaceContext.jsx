/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { wsClient } from '../ws';
import { useAuth } from './AuthContext';

const SpaceContext = createContext(null);

export function SpaceProvider({ children }) {
  const { token } = useAuth();
  const [spaces, setSpaces] = useState([]);
  const [activeSpace, setActiveSpace] = useState(null);
  const [members, setMembers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [posts, setPosts] = useState([]);
  const [events, setEvents] = useState([]);
  const [balances, setBalances] = useState({});
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isLoadingSpaces, setIsLoadingSpaces] = useState(false);
  const [isLoadingActiveSpace, setIsLoadingActiveSpace] = useState(false);
  const [spaceError, setSpaceError] = useState(null);

  // Load spaces when authenticated
  const loadSpaces = useCallback(async () => {
    if (!token) return;
    setIsLoadingSpaces(true);
    try {
      const result = await api.getSpaces();
      setSpaces(result.spaces || []);
    } catch (err) {
      console.error('Failed to load spaces:', err);
      setSpaceError(err.message || 'Не удалось загрузить пространства');
    } finally {
      setIsLoadingSpaces(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (token) {
        loadSpaces();
      } else {
        setSpaces([]);
        setActiveSpace(null);
        setMembers([]);
        setTransactions([]);
        setTasks([]);
        setPosts([]);
        setEvents([]);
        setBalances({});
        setOnlineUsers([]);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [token, loadSpaces]);

  // Helper to refetch balance when transactions are added
  const refetchBalance = useCallback(async () => {
    if (!activeSpace) return;
    try {
      const result = await api.getBalance(activeSpace.id);
      setBalances(result.balances || {});
    } catch (err) {
      console.error('Failed to refetch balance:', err);
    }
  }, [activeSpace]);

  // Select and load active space detail modules
  const selectSpace = useCallback(async (spaceId) => {
    if (!spaceId) {
      setActiveSpace(null);
      return;
    }
    setIsLoadingActiveSpace(true);
    setSpaceError(null);
    try {
      // 1. Fetch space details and members
      const spaceDetail = await api.getSpace(spaceId);
      setActiveSpace(spaceDetail.space);
      setMembers(spaceDetail.members || []);

      // 2. Fetch all modules in parallel
      const [txs, tsk, pst, evt, bal] = await Promise.all([
        api.getTransactions(spaceId).catch(() => ({ transactions: [] })),
        api.getTasks(spaceId).catch(() => ({ tasks: [] })),
        api.getPosts(spaceId).catch(() => ({ posts: [] })),
        api.getEvents(spaceId).catch(() => ({ events: [] })),
        api.getBalance(spaceId).catch(() => ({ balances: {} })),
      ]);

      setTransactions(txs.transactions || []);
      setTasks(tsk.tasks || []);
      setPosts(pst.posts || []);
      
      // Sort events by date ascending
      const sortedEvents = (evt.events || []).sort((a, b) => a.start_at - b.start_at);
      setEvents(sortedEvents);
      
      setBalances(bal.balances || {});
      setOnlineUsers([]); // Reset online users, waiting for presence event
    } catch (err) {
      console.error('Failed to load space data:', err);
      setSpaceError(err.message || 'Ошибка загрузки данных пространства');
    } finally {
      setIsLoadingActiveSpace(false);
    }
  }, []);

  // Listen for real-time WebSocket events when activeSpace is selected
  useEffect(() => {
    if (!activeSpace || !token) return;

    // Send subscribe message
    wsClient.subscribe(activeSpace.id);

    // Register callback for WS events
    const unsubscribe = wsClient.addListener((event) => {
      // Check if event is for the active space
      if (event.space_id !== activeSpace.id) return;

      console.log('Reacting to WebSocket event:', event);

      switch (event.type) {
        case 'tx.created':
          setTransactions((prev) => {
            if (prev.some((t) => t.id === event.payload.id)) return prev;
            return [event.payload, ...prev];
          });
          refetchBalance();
          break;

        case 'task.created':
          setTasks((prev) => {
            if (prev.some((t) => t.id === event.payload.id)) return prev;
            return [event.payload, ...prev];
          });
          break;

        case 'task.updated':
          setTasks((prev) =>
            prev.map((t) => (t.id === event.payload.id ? event.payload : t))
          );
          break;

        case 'post.created':
          setPosts((prev) => {
            if (prev.some((p) => p.id === event.payload.id)) return prev;
            return [event.payload, ...prev];
          });
          break;

        case 'event.created':
          setEvents((prev) => {
            if (prev.some((e) => e.id === event.payload.id)) return prev;
            const updated = [event.payload, ...prev];
            return updated.sort((a, b) => a.start_at - b.start_at);
          });
          break;

        case 'presence':
          setOnlineUsers(event.payload.online || []);
          break;

        default:
          break;
      }
    });

    return () => {
      unsubscribe();
    };
  }, [activeSpace, token, refetchBalance]);

  // Operations
  const createSpace = async (name, type) => {
    setSpaceError(null);
    try {
      const result = await api.createSpace(name, type);
      await loadSpaces();
      return result.space;
    } catch (err) {
      setSpaceError(err.message || 'Ошибка создания пространства');
      throw err;
    }
  };

  const joinSpace = async (spaceId) => {
    setSpaceError(null);
    try {
      const result = await api.joinSpace(spaceId);
      await loadSpaces();
      return result;
    } catch (err) {
      setSpaceError(err.message || 'Ошибка при вступлении в пространство');
      throw err;
    }
  };

  const createTransaction = async (data) => {
    if (!activeSpace) return;
    try {
      const result = await api.createTransaction(activeSpace.id, data);
      // Wait for WS event to update state, but can optionally add it manually
      // Contract says WS event will be broadcasted, which will update it.
      return result.transaction;
    } catch (err) {
      console.error('Failed to create transaction:', err);
      throw err;
    }
  };

  const createTask = async (data) => {
    if (!activeSpace) return;
    try {
      const result = await api.createTask(activeSpace.id, data);
      return result.task;
    } catch (err) {
      console.error('Failed to create task:', err);
      throw err;
    }
  };

  const updateTask = async (taskId, data) => {
    if (!activeSpace) return;
    try {
      const result = await api.updateTask(activeSpace.id, taskId, data);
      return result.task;
    } catch (err) {
      console.error('Failed to update task:', err);
      throw err;
    }
  };

  const createPost = async (data) => {
    if (!activeSpace) return;
    try {
      const result = await api.createPost(activeSpace.id, data);
      return result.post;
    } catch (err) {
      console.error('Failed to create post:', err);
      throw err;
    }
  };

  const createEvent = async (data) => {
    if (!activeSpace) return;
    try {
      const result = await api.createEvent(activeSpace.id, data);
      return result.event;
    } catch (err) {
      console.error('Failed to create event:', err);
      throw err;
    }
  };

  const value = {
    spaces,
    activeSpace,
    members,
    transactions,
    tasks,
    posts,
    events,
    balances,
    onlineUsers,
    isLoadingSpaces,
    isLoadingActiveSpace,
    spaceError,
    loadSpaces,
    selectSpace,
    createSpace,
    joinSpace,
    createTransaction,
    createTask,
    updateTask,
    createPost,
    createEvent,
    refetchBalance,
  };

  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

export function useSpace() {
  const context = useContext(SpaceContext);
  if (!context) {
    throw new Error('useSpace must be used within a SpaceProvider');
  }
  return context;
}
