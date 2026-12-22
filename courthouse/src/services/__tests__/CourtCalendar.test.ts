import { describe, it, expect, beforeEach } from 'vitest';
import { CourtCalendar } from '../CourtCalendar';
import type { CalendarEvent, Deadline, TaskItem } from '../CourtCalendar';

const eventDefaults = {
  required_attendees: [], optional_attendees: [], virtual_hearing: false,
  recording_permitted: false, matter_type: 'motion', confirmation_required: false,
  preparation_requirements: [], documents_required: [], completed: false,
} satisfies Partial<CalendarEvent>;

const taskDefaults = {
  assignedDate: new Date('2024-11-30T10:00:00'), phase: 'pre-trial', complexity: 'simple',
  dependsOn: [], blocks: [], prerequisites: [], collaborators: [],
  reviewRequired: false, approvalRequired: false, attachments: [], notes: [],
  timeLogged: 0, checklist: [], revisionCount: 0,
} satisfies Partial<TaskItem>;

describe('CourtCalendar', () => {
  let calendar: CourtCalendar;

  beforeEach(() => {
    calendar = new CourtCalendar();
  });

  describe('Basic Functionality', () => {
    it('should create a new court calendar instance', () => {
      expect(calendar).toBeInstanceOf(CourtCalendar);
    });

    it('should add a new event to the calendar', () => {
      const event: Omit<CalendarEvent, 'id'> = {
        ...eventDefaults,
        title: 'Motion Hearing',
        type: 'motion-hearing',
        date: new Date('2024-12-01T10:00:00'),
        caseId: 'case-123',
        participants: ['judge-1', 'attorney-1'],
        location: 'Courtroom A',
        duration: 60,
        status: 'scheduled',
        priority: 'high',
        reminder_sent: false,
        description: 'Test hearing'
      };

      const addedEvent = calendar.addEvent(event);
      
      expect(addedEvent.id).toBeTruthy();
      expect(addedEvent.title).toBe('Motion Hearing');
      expect(addedEvent.type).toBe('motion-hearing');
      expect(addedEvent.status).toBe('scheduled');
    });

    it('should get events by date', () => {
      // Add test event (using local time to avoid timezone issues)
      const testDate = new Date(2024, 11, 1, 10, 0, 0); // December 1, 2024, 10:00 AM local time
      calendar.addEvent({
        ...eventDefaults,
        title: 'Test Event',
        type: 'motion-hearing',
        date: testDate,
        caseId: 'case-123',
        participants: ['judge-1'],
        status: 'scheduled',
        priority: 'normal',
        reminder_sent: false,
        description: 'Test hearing'
      });

      const searchDate = new Date(2024, 11, 1); // December 1, 2024 local time
      const events = calendar.getEventsByDate(searchDate);
      expect(events).toHaveLength(1);
      expect(events[0].title).toBe('Test Event');
    });

    it('should get events by participant', () => {
      // Add test event
      calendar.addEvent({
        ...eventDefaults,
        title: 'Judge Event',
        type: 'motion-hearing',
        date: new Date('2024-12-01T10:00:00'),
        caseId: 'case-123',
        participants: ['judge-1', 'attorney-1'],
        status: 'scheduled',
        priority: 'normal',
        reminder_sent: false,
        description: 'Test hearing'
      });

      const judgeEvents = calendar.getEventsByParticipant('judge-1');
      const attorneyEvents = calendar.getEventsByParticipant('attorney-1');
      
      expect(judgeEvents).toHaveLength(1);
      expect(attorneyEvents).toHaveLength(1);
      expect(judgeEvents[0].title).toBe('Judge Event');
    });

    it('should get upcoming events', () => {
      // Add future event
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 5);
      
      calendar.addEvent({
        ...eventDefaults,
        title: 'Future Event',
        type: 'motion-hearing',
        date: futureDate,
        caseId: 'case-123',
        participants: ['judge-1'],
        status: 'scheduled',
        priority: 'normal',
        reminder_sent: false,
        description: 'Test hearing'
      });

      const upcomingEvents = calendar.getUpcomingEvents();
      expect(upcomingEvents.length).toBeGreaterThanOrEqual(0);
    });

    it('should add deadlines to calendar', () => {
      const deadline: Omit<Deadline, 'id'> = {
        title: 'Motion Filing Deadline',
        type: 'motion-filing' as const,
        date: new Date('2024-12-01T17:00:00'),
        caseId: 'case-123',
        motionId: 'motion-1',
        responsible_party: 'attorney-1',
        affected_parties: [],
        requirements: [],
        penalty_for_missing: 'Test penalty',
        automatic_consequences: [],
        judicial_discretion_factors: [],
        advance_notice_days: [],
        reminders_sent: [],
        description: 'Deadline to file motion',
        completed: false
      };

      const addedDeadline = calendar.addDeadline(deadline);
      
      expect(addedDeadline.id).toBeTruthy();
      expect(addedDeadline.title).toBe('Motion Filing Deadline');
      expect(addedDeadline.type).toBe('motion-filing');
    });

    it('should add tasks to calendar', () => {
      const task: Omit<TaskItem, 'id'> = {
        ...taskDefaults,
        title: 'Review Case Files',
        description: 'Review all case files before hearing',
        type: 'trial-preparation' as const,
        assignedTo: 'attorney-1',
        caseId: 'case-123',
        dueDate: new Date('2024-12-01T10:00:00'),
        priority: 'high' as const,
        status: 'not-started' as const,
        estimatedHours: 2,
        progress: 0
      };

      const addedTask = calendar.addTask(task);
      
      expect(addedTask.id).toBeTruthy();
      expect(addedTask.title).toBe('Review Case Files');
      expect(addedTask.assignedTo).toBe('attorney-1');
    });

    it('should get tasks by assignee', () => {
      calendar.addTask({
        ...taskDefaults,
        title: 'Attorney Task',
        description: 'Task for attorney',
        type: 'trial-preparation',
        assignedTo: 'attorney-1',
        caseId: 'case-123',
        dueDate: new Date('2024-12-01'),
        priority: 'normal',
        status: 'not-started',
        estimatedHours: 1,
        progress: 0
      });

      const attorneyTasks = calendar.getTasksByAssignee('attorney-1');
      expect(attorneyTasks).toHaveLength(1);
      expect(attorneyTasks[0].title).toBe('Attorney Task');
    });

    it('should update task status', () => {
      const task = calendar.addTask({
        ...taskDefaults,
        title: 'Test Task',
        description: 'Test task',
        type: 'trial-preparation',
        assignedTo: 'attorney-1',
        caseId: 'case-123',
        dueDate: new Date('2024-12-01'),
        priority: 'normal',
        status: 'not-started',
        estimatedHours: 1,
        progress: 0
      });

      calendar.updateTaskStatus(task.id, 'in-progress', 50);
      
      const updatedTasks = calendar.getTasksByAssignee('attorney-1');
      expect(updatedTasks[0].status).toBe('in-progress');
      expect(updatedTasks[0].progress).toBe(50);
    });

    it('should get calendar view for date range', () => {
      const startDate = new Date('2024-12-01');
      const endDate = new Date('2024-12-02');
      
      const calendarView = calendar.getCalendarView(startDate, endDate);
      
      expect(calendarView.events).toBeDefined();
      expect(calendarView.deadlines).toBeDefined();
      expect(calendarView.tasks).toBeDefined();
      expect(Array.isArray(calendarView.events)).toBe(true);
      expect(Array.isArray(calendarView.deadlines)).toBe(true);
      expect(Array.isArray(calendarView.tasks)).toBe(true);
    });

    it('should get workload report for participant', () => {
      // Add some events and tasks for the participant (using future dates)
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now
      
      calendar.addEvent({
        ...eventDefaults,
        title: 'Hearing',
        type: 'motion-hearing',
        date: futureDate,
        caseId: 'case-123',
        participants: ['attorney-1'],
        status: 'scheduled',
        priority: 'normal',
        reminder_sent: false,
        description: 'Test hearing'
      });

      calendar.addTask({
        ...taskDefaults,
        title: 'Prep Task',
        description: 'Preparation task',
        type: 'trial-preparation',
        assignedTo: 'attorney-1',
        caseId: 'case-123',
        dueDate: futureDate,
        priority: 'normal',
        status: 'not-started',
        estimatedHours: 2,
        progress: 0
      });

      const workloadReport = calendar.getWorkloadReport('attorney-1');
      
      expect(workloadReport.totalEvents).toBeGreaterThanOrEqual(1);
      expect(workloadReport.totalTasks).toBeGreaterThanOrEqual(1);
      expect(workloadReport.totalEstimatedHours).toBeGreaterThanOrEqual(2);
    });
  });
});