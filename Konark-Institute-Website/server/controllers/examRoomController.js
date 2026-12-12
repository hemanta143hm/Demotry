const ExamRoom = require('../models/ExamRoom');
const ExamSchedule = require('../models/ExamSchedule');

/**
 * POST /api/exam-rooms
 * Create a new examination room/hall (Owner only)
 */
const createExamRoom = async (req, res) => {
  try {
    const { roomName, building, floor, capacity, roomType, facilities, status } = req.body;

    if (!roomName || typeof roomName !== 'string' || roomName.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Room name is required' });
    }

    if (!building || typeof building !== 'string' || building.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Building name is required' });
    }

    const numCapacity = parseInt(capacity, 10);
    if (isNaN(numCapacity) || numCapacity < 1) {
      return res
        .status(400)
        .json({ success: false, message: 'Room capacity must be a positive integer' });
    }

    // Uniqueness check
    const existing = await ExamRoom.findOne({
      roomName: { $regex: new RegExp(`^${roomName.trim()}$`, 'i') },
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A room with the name '${roomName.trim()}' already exists.`,
      });
    }

    const roomId = await ExamRoom.generateRoomId();

    const room = new ExamRoom({
      roomId,
      roomName: roomName.trim(),
      building: building.trim(),
      floor: floor ? floor.trim() : 'Ground Floor',
      capacity: numCapacity,
      roomType: roomType || 'CLASSROOM',
      facilities: Array.isArray(facilities)
        ? facilities.map((f) => String(f).trim()).filter(Boolean)
        : typeof facilities === 'string'
          ? facilities
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      status: status || 'ACTIVE',
    });

    await room.save();

    return res.status(201).json({
      success: true,
      message: `Exam Room '${room.roomName}' (${room.roomId}) created successfully`,
      data: room.toSafeObject(),
    });
  } catch (error) {
    console.error('[Create Exam Room Error]', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to create exam room: ' + error.message,
    });
  }
};

/**
 * GET /api/exam-rooms
 * List examination rooms with filtering
 */
const getExamRooms = async (req, res) => {
  try {
    const { status, building, roomType, search, activeOnly } = req.query;

    const query = {};
    if (activeOnly === 'true' || activeOnly === true) {
      query.status = 'ACTIVE';
    } else if (status) {
      query.status = status;
    }

    if (building) query.building = { $regex: building, $options: 'i' };
    if (roomType) query.roomType = roomType;

    if (search) {
      query.$or = [
        { roomName: { $regex: search, $options: 'i' } },
        { roomId: { $regex: search, $options: 'i' } },
        { building: { $regex: search, $options: 'i' } },
      ];
    }

    const rooms = await ExamRoom.find(query).sort({ building: 1, floor: 1, roomName: 1 });

    return res.status(200).json({
      success: true,
      data: rooms.map((r) => r.toSafeObject()),
      total: rooms.length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch exam rooms: ' + error.message,
    });
  }
};

/**
 * GET /api/exam-rooms/:id
 */
const getExamRoomById = async (req, res) => {
  try {
    const { id } = req.params;
    let room = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      room = await ExamRoom.findById(id);
    }
    if (!room) {
      room = await ExamRoom.findOne({ roomId: id.toUpperCase() });
    }

    if (!room) {
      return res.status(404).json({ success: false, message: 'Exam room not found' });
    }

    return res.status(200).json({
      success: true,
      data: room.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve exam room',
    });
  }
};

/**
 * PUT /api/exam-rooms/:id
 */
const updateExamRoom = async (req, res) => {
  try {
    const { id } = req.params;
    let room = await ExamRoom.findById(id);
    if (!room) {
      room = await ExamRoom.findOne({ roomId: id.toUpperCase() });
    }

    if (!room) {
      return res.status(404).json({ success: false, message: 'Exam room not found' });
    }

    const { roomName, building, floor, capacity, roomType, facilities, status } = req.body;

    if (roomName && roomName.trim() !== room.roomName) {
      const duplicate = await ExamRoom.findOne({
        _id: { $ne: room._id },
        roomName: { $regex: new RegExp(`^${roomName.trim()}$`, 'i') },
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Another room named '${roomName.trim()}' already exists`,
        });
      }
      room.roomName = roomName.trim();
    }

    if (building) room.building = building.trim();
    if (floor !== undefined) room.floor = floor.trim();
    if (capacity !== undefined) {
      const numCapacity = parseInt(capacity, 10);
      if (isNaN(numCapacity) || numCapacity < 1) {
        return res.status(400).json({ success: false, message: 'Invalid capacity value' });
      }
      room.capacity = numCapacity;
    }
    if (roomType) room.roomType = roomType;
    if (facilities !== undefined) {
      room.facilities = Array.isArray(facilities)
        ? facilities.map((f) => String(f).trim()).filter(Boolean)
        : typeof facilities === 'string'
          ? facilities
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
    }
    if (status) room.status = status;

    await room.save();

    return res.status(200).json({
      success: true,
      message: 'Exam room updated successfully',
      data: room.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update exam room: ' + error.message,
    });
  }
};

/**
 * PATCH /api/exam-rooms/:id/status
 */
const updateExamRoomStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'ACTIVE' or 'INACTIVE'",
      });
    }

    let room = await ExamRoom.findById(id);
    if (!room) {
      room = await ExamRoom.findOne({ roomId: id.toUpperCase() });
    }

    if (!room) {
      return res.status(404).json({ success: false, message: 'Exam room not found' });
    }

    room.status = status;
    await room.save();

    return res.status(200).json({
      success: true,
      message: `Room '${room.roomName}' status updated to ${status}`,
      data: room.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update room status: ' + error.message,
    });
  }
};

/**
 * DELETE /api/exam-rooms/:id
 */
const deleteExamRoom = async (req, res) => {
  try {
    const { id } = req.params;
    let room = await ExamRoom.findById(id);
    if (!room) {
      room = await ExamRoom.findOne({ roomId: id.toUpperCase() });
    }

    if (!room) {
      return res.status(404).json({ success: false, message: 'Exam room not found' });
    }

    // Check if room is referenced by any exam schedules
    const usageCount = await ExamSchedule.countDocuments({ roomId: room._id });
    if (usageCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete room '${room.roomName}' because it is associated with ${usageCount} exam schedule(s). Please deactivate it instead.`,
      });
    }

    await ExamRoom.findByIdAndDelete(room._id);

    return res.status(200).json({
      success: true,
      message: `Exam Room '${room.roomName}' deleted successfully`,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete exam room: ' + error.message,
    });
  }
};

module.exports = {
  createExamRoom,
  getExamRooms,
  getExamRoomById,
  updateExamRoom,
  updateExamRoomStatus,
  deleteExamRoom,
};
