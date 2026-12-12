const CampusEvent = require('../models/CampusEvent');
const EventRegistration = require('../models/EventRegistration');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const { createSingleNotification } = require('../services/notificationService');

/**
 * GET /api/events
 * List campus events with filters
 */
exports.getEvents = async (req, res, next) => {
  try {
    const { status, category, search } = req.query;
    const query = {};

    if (status && status !== 'ALL') {
      query.status = status;
    }

    if (category && category !== 'ALL') {
      query.category = category.toUpperCase();
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { title: { $regex: s, $options: 'i' } },
        { organizer: { $regex: s, $options: 'i' } },
        { venue: { $regex: s, $options: 'i' } },
        { eventId: { $regex: s, $options: 'i' } },
      ];
    }

    const events = await CampusEvent.find(query).sort({ startDate: 1, createdAt: -1 }).lean();

    // If authenticated user, flag if registered
    if (req.user) {
      const myRegs = await EventRegistration.find({
        userId: req.user.userId,
        status: 'REGISTERED',
      })
        .select('eventId registrationId')
        .lean();

      const regMap = {};
      myRegs.forEach((r) => {
        regMap[r.eventId] = r.registrationId;
      });

      const enriched = events.map((e) => ({
        ...e,
        isRegistered: !!regMap[e.eventId],
        registrationId: regMap[e.eventId] || null,
        isFull: e.registeredCount >= e.capacity,
      }));

      return res.status(200).json({
        success: true,
        data: enriched,
      });
    }

    res.status(200).json({
      success: true,
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/events/:id
 * Retrieve event details
 */
exports.getEventById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let event = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      event = await CampusEvent.findById(id).lean();
    }
    if (!event) {
      event = await CampusEvent.findOne({ eventId: id.toUpperCase() }).lean();
    }

    if (!event) {
      return res.status(404).json({
        success: false,
        message: `Event '${id}' not found.`,
      });
    }

    let isRegistered = false;
    let registrationId = null;
    if (req.user) {
      const reg = await EventRegistration.findOne({
        eventId: event.eventId,
        userId: req.user.userId,
        status: 'REGISTERED',
      }).lean();
      if (reg) {
        isRegistered = true;
        registrationId = reg.registrationId;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        ...event,
        isRegistered,
        registrationId,
        isFull: event.registeredCount >= event.capacity,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/events
 * Create new campus event
 * Access: OWNER only
 */
exports.createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      organizer,
      venue,
      startDate,
      endDate,
      registrationDeadline,
      capacity,
      image,
      status,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Event title is required.' });
    }
    if (!venue || !venue.trim()) {
      return res.status(400).json({ success: false, message: 'Event venue is required.' });
    }
    if (!startDate) {
      return res.status(400).json({ success: false, message: 'Event start date is required.' });
    }
    if (!endDate) {
      return res.status(400).json({ success: false, message: 'Event end date is required.' });
    }
    if (!registrationDeadline) {
      return res.status(400).json({ success: false, message: 'Registration deadline is required.' });
    }

    const eventId = await CampusEvent.generateEventId();

    const event = new CampusEvent({
      eventId,
      title: title.trim(),
      description: (description || '').trim(),
      category: category || 'TECHNICAL',
      organizer: (organizer || 'KIST College').trim(),
      venue: venue.trim(),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      registrationDeadline: new Date(registrationDeadline),
      capacity: parseInt(capacity) || 100,
      image: (image || '').trim(),
      status: status || 'UPCOMING',
      createdBy: req.user.userId,
    });

    await event.save();

    // Broadcast notification to students and teachers
    (async () => {
      try {
        const users = await User.find({
          role: { $in: ['STUDENT', 'TEACHER'] },
          status: { $ne: 'SUSPENDED' },
        })
          .select('userId role')
          .lean();

        for (const u of users) {
          createSingleNotification({
            userId: u.userId,
            title: `Campus Event: ${event.title}`,
            message: `Join "${event.title}" on ${new Date(event.startDate).toLocaleDateString()} at ${event.venue}. Register before ${new Date(event.registrationDeadline).toLocaleDateString()}.`,
            notificationType: 'EVENT',
            priority: 'NORMAL',
            actionUrl: u.role === 'STUDENT' ? 'events.html' : 'events.html',
          }).catch(() => {});
        }
      } catch (_) {}
    })();

    res.status(201).json({
      success: true,
      message: `Event '${event.title}' announced successfully.`,
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/events/:id
 * Update event
 * Access: OWNER only
 */
exports.updateEvent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await CampusEvent.findOne({
      $or: [{ eventId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: `Event '${id}' not found.` });
    }

    const fields = ['title', 'description', 'category', 'organizer', 'venue', 'image', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) event[f] = req.body[f];
    });

    if (req.body.capacity !== undefined) event.capacity = parseInt(req.body.capacity) || 100;
    if (req.body.startDate) event.startDate = new Date(req.body.startDate);
    if (req.body.endDate) event.endDate = new Date(req.body.endDate);
    if (req.body.registrationDeadline) event.registrationDeadline = new Date(req.body.registrationDeadline);

    await event.save();

    res.status(200).json({
      success: true,
      message: 'Event updated successfully.',
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/events/:id/status
 * Access: OWNER only
 */
exports.updateEventStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'UPCOMING', 'ACTIVE', 'COMPLETED', or 'CANCELLED'.",
      });
    }

    const event = await CampusEvent.findOne({
      $or: [{ eventId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: `Event '${id}' not found.` });
    }

    event.status = status;
    await event.save();

    res.status(200).json({
      success: true,
      message: `Event status updated to '${status}'.`,
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/events/:id/register or POST /api/events/register
 * Student or Teacher registers for event
 */
exports.registerForEvent = async (req, res, next) => {
  try {
    const eventIdParam = req.params.id || req.body.eventId;

    if (!eventIdParam || !eventIdParam.trim()) {
      return res.status(400).json({ success: false, message: 'Event ID is required.' });
    }

    const event = await CampusEvent.findOne({
      $or: [
        { eventId: eventIdParam.trim().toUpperCase() },
        ...(eventIdParam.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: eventIdParam }] : []),
      ],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: `Event '${eventIdParam}' not found.` });
    }

    if (['COMPLETED', 'CANCELLED'].includes(event.status)) {
      return res.status(400).json({
        success: false,
        message: `Registrations closed. Event is ${event.status}.`,
      });
    }

    if (new Date() > new Date(event.registrationDeadline)) {
      return res.status(400).json({
        success: false,
        message: `Registration deadline (${new Date(event.registrationDeadline).toLocaleDateString()}) has passed.`,
      });
    }

    if (event.registeredCount >= event.capacity) {
      return res.status(400).json({
        success: false,
        message: `Event has reached full capacity (${event.capacity} seats).`,
      });
    }

    // Check existing registration
    const existing = await EventRegistration.findOne({
      eventId: event.eventId,
      userId: req.user.userId,
    });

    if (existing) {
      if (existing.status === 'REGISTERED') {
        return res.status(409).json({
          success: false,
          message: `You are already registered for this event (Reg ID: ${existing.registrationId}).`,
        });
      }
      // Re-activate if was cancelled
      existing.status = 'REGISTERED';
      existing.registeredAt = new Date();
      await existing.save();

      event.registeredCount = Math.min(event.capacity, event.registeredCount + 1);
      await event.save();

      return res.status(200).json({
        success: true,
        message: `Successfully re-registered for ${event.title}!`,
        data: existing,
      });
    }

    // Resolve student or faculty identity
    let studentId = null;
    let facultyId = null;
    if (req.user.role === 'STUDENT') {
      const student = await Student.findOne({ userId: req.user.userId });
      if (student) studentId = student.studentId;
    } else if (req.user.role === 'TEACHER') {
      const faculty = await Faculty.findOne({ userId: req.user.userId });
      if (faculty) facultyId = faculty.facultyId;
    }

    const registrationId = await EventRegistration.generateRegistrationId();

    const registration = new EventRegistration({
      registrationId,
      eventId: event.eventId,
      userId: req.user.userId,
      studentId,
      facultyId,
      role: req.user.role,
      status: 'REGISTERED',
      registeredAt: new Date(),
    });

    event.registeredCount = Math.min(event.capacity, event.registeredCount + 1);

    await Promise.all([registration.save(), event.save()]);

    // Send confirmation notification
    createSingleNotification({
      userId: req.user.userId,
      title: `Event Registration Confirmed: ${event.title}`,
      message: `You have successfully registered for ${event.title} (Pass ID: ${registrationId}). Date: ${new Date(event.startDate).toLocaleDateString()} at ${event.venue}.`,
      notificationType: 'EVENT',
      priority: 'NORMAL',
      actionUrl: 'events.html',
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Successfully registered for '${event.title}'!`,
      data: {
        registration,
        event: {
          title: event.title,
          venue: event.venue,
          startDate: event.startDate,
          registeredCount: event.registeredCount,
          capacity: event.capacity,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/events/registrations/me
 * User's own registered events
 */
exports.getMyRegistrations = async (req, res, next) => {
  try {
    const registrations = await EventRegistration.find({
      userId: req.user.userId,
      status: 'REGISTERED',
    })
      .sort({ registeredAt: -1 })
      .lean();

    const enriched = await Promise.all(
      registrations.map(async (reg) => {
        const event = await CampusEvent.findOne({ eventId: reg.eventId }).lean();
        return {
          ...reg,
          event: event || null,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/events/:id/registrations
 * List registrations for a specific event
 * Access: OWNER only
 */
exports.getEventRegistrations = async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await CampusEvent.findOne({
      $or: [{ eventId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!event) {
      return res.status(404).json({ success: false, message: `Event '${id}' not found.` });
    }

    const registrations = await EventRegistration.find({ eventId: event.eventId })
      .sort({ registeredAt: -1 })
      .lean();

    const enriched = await Promise.all(
      registrations.map(async (reg) => {
        let name = 'Unknown';
        let email = '';
        const user = await User.findOne({ userId: reg.userId }).select('name email').lean();
        if (user) {
          name = user.name;
          email = user.email;
        }
        return {
          ...reg,
          name,
          email,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/events/registrations/:id/cancel
 * Cancel registration
 */
exports.cancelRegistration = async (req, res, next) => {
  try {
    const { id } = req.params;

    const registration = await EventRegistration.findOne({
      $or: [
        { registrationId: id.toUpperCase() },
        ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : []),
      ],
    });

    if (!registration) {
      return res.status(404).json({ success: false, message: `Registration '${id}' not found.` });
    }

    // Security check: borrower or owner
    if (req.user.role !== 'OWNER' && registration.userId !== req.user.userId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (registration.status === 'CANCELLED') {
      return res.status(400).json({ success: false, message: 'Registration is already cancelled.' });
    }

    registration.status = 'CANCELLED';
    await registration.save();

    // Decrement registeredCount
    const event = await CampusEvent.findOne({ eventId: registration.eventId });
    if (event) {
      event.registeredCount = Math.max(0, event.registeredCount - 1);
      await event.save();
    }

    res.status(200).json({
      success: true,
      message: 'Event registration successfully cancelled.',
      data: registration,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/events/stats
 * Campus events statistics
 */
exports.getStats = async (req, res, next) => {
  try {
    const now = new Date();
    const [totalEvents, upcomingEvents, totalRegistrations, completedEvents] = await Promise.all([
      CampusEvent.countDocuments(),
      CampusEvent.countDocuments({ status: 'UPCOMING', startDate: { $gte: now } }),
      EventRegistration.countDocuments({ status: 'REGISTERED' }),
      CampusEvent.countDocuments({ status: 'COMPLETED' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalEvents,
        upcomingEvents,
        totalRegistrations,
        completedEvents,
      },
    });
  } catch (error) {
    next(error);
  }
};
