
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { SessionsService } from './sessions.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { ScheduleConflictService } from './schedule-conflict.service';

const SESSION_DATE = new Date('2027-01-01T00:00:00.000Z');

function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const base = {
    conference: { findFirst: jest.fn(), update: jest.fn() },
    programSession: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    conferenceSetting: { findUnique: jest.fn().mockResolvedValue(null) },
    conferenceTrack: {
      findFirst: jest.fn().mockResolvedValue({ id: 'track-1' }),
    },
    // Every requested speaker belongs to the conference.
    speaker: {
      count: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(where.id.in.length),
      ),
    },
    sessionSpeaker: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    presentationAssignment: {
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
    },
    $transaction: jest.fn((callback: (transaction: unknown) => unknown) =>
      callback(base),
    ),
  };

  const baseRecord = base as unknown as Record<
    string,
    Record<string, jest.Mock>
  >;

  for (const [model, methods] of Object.entries(overrides)) {
    Object.assign(baseRecord[model], methods);
  }

  return base as unknown as PrismaService;
}

function fakeConflictService(
  overrides: Partial<Record<keyof ScheduleConflictService, jest.Mock>> = {},
) {
  return {
    assertValidWindow: jest.fn(),
    assertPresentationWithinSession: jest.fn(),
    assertNoAbstractDoubleBooking: jest.fn().mockResolvedValue(undefined),
    assertNoSpeakerOverlap: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as ScheduleConflictService;
}

const window = {
  startTime: '2027-01-01T10:00:00Z',
  endTime: '2027-01-01T11:00:00Z',
};

function validConference() {
  return {
    id: 'conf-1',
    startDate: new Date('2027-01-01T00:00:00.000Z'),
    endDate: new Date('2027-03-03T00:00:00.000Z'),
    timezone: 'Asia/Kolkata',
  };
}

function validSession(overrides: Record<string, unknown> = {}) {
  return {
    id: 'session-1',
    conferenceId: 'conf-1',
    status: 'DRAFT',
    sessionDate: SESSION_DATE,
    startTime: new Date(window.startTime),
    endTime: new Date(window.endTime),
    ...overrides,
  };
}

describe('SessionsService.create', () => {
  it('throws NotFoundException when the conference is outside the caller organization', async () => {
    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    });
    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.create('org-1', 'conf-x', {
  title: 'Opening Keynote',
  room: 'Main Hall',
  sessionDate: '2027-01-03',
  ...window,
})
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a window where endTime is not after startTime', async () => {
  const prisma = fakePrisma({
    conference: {
      findFirst: jest.fn().mockResolvedValue(validConference()),
      update: jest.fn(),
    },
  });

  const conflictService = fakeConflictService({
    assertValidWindow: jest.fn(() => {
      throw new BadRequestException('endTime must be after startTime.');
    }),
  });

  const service = new SessionsService(prisma, conflictService);

  await expect(
    service.create('org-1', 'conf-1', {
  title: 'Opening Keynote',
  room: 'Main Hall',
  sessionDate: '...',
  startTime: window.startTime,
  endTime: window.startTime,
})
  ).rejects.toBeInstanceOf(BadRequestException);
});

  it('creates a DRAFT session for a valid date and time window', async () => {
    const create = jest
      .fn()
      .mockResolvedValue({ id: 'session-1', status: 'DRAFT' });

    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
        update: jest.fn(),
      },
      programSession: {
        create,
        update: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await service.create('org-1', 'conf-1', {
      title: 'Opening Keynote',
      trackId: 'track-1',
      description: 'Kickoff',
      room: 'Hall A',
      sessionDate: '2027-01-01',
      sessionType: 'PLENARY',
      ...window,
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        conferenceId: 'conf-1',
        trackId: 'track-1',
        title: 'Opening Keynote',
        description: 'Kickoff',
        room: 'Hall A',
        sessionDate: new Date('2027-01-01'),
        startTime: new Date(window.startTime),
        endTime: new Date(window.endTime),
        sessionType: 'PLENARY',
        status: 'DRAFT',
      },
    });
  });

  it('rejects a session date outside the conference date range', async () => {
    const create = jest.fn();

    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
        update: jest.fn(),
      },
      programSession: {
        create,
        update: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.create('org-1', 'conf-1', {
        title: 'Out of range session',
        room: 'Hall A',
        sessionDate: '2026-10-20',
        ...window,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(create).not.toHaveBeenCalled();
  });
});

describe('SessionsService.update', () => {
  it('throws NotFoundException when the session is outside the caller organization', async () => {
    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    });
    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.update('org-1', 'session-x', { title: 'New Title' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('bumps the conference scheduleVersion when editing an already-published session', async () => {
    const conferenceUpdate = jest.fn();

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(
          validSession({ status: 'PUBLISHED' }),
        ),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'session-1' }),
        findMany: jest.fn(),
      },
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
        update: conferenceUpdate,
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await service.update('org-1', 'session-1', {
      title: 'Updated Title',
    });

    expect(conferenceUpdate).toHaveBeenCalledWith({
      where: { id: 'conf-1' },
      data: { scheduleVersion: { increment: 1 } },
    });
  });

  it('does not bump scheduleVersion when editing a DRAFT session', async () => {
    const conferenceUpdate = jest.fn();

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(
          validSession({ status: 'DRAFT' }),
        ),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'session-1' }),
        findMany: jest.fn(),
      },
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
        update: conferenceUpdate,
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await service.update('org-1', 'session-1', {
      title: 'Updated Title',
    });

    expect(conferenceUpdate).not.toHaveBeenCalled();
  });

  it('rejects an update that moves the session outside the conference dates', async () => {
    const update = jest.fn();

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(validSession()),
        create: jest.fn(),
        update,
        findMany: jest.fn(),
      },
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
        update: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.update('org-1', 'session-1', {
        sessionDate: '2026-10-20',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(update).not.toHaveBeenCalled();
  });
});

describe('SessionsService.update of a session with talks', () => {
  const at = (time: string) => new Date(`2027-01-01T${time}:00Z`);

  // The session is from 10:00 to 11:00 UTC, its only talk from 10:30 to 10:50.
  async function change(startTime: string, endTime: string) {
    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(validSession()),
      },
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
      },
      presentationAssignment: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'talk-1',
            abstractId: null,
            startTime: at('10:30'),
            endTime: at('10:50'),
          },
        ]),
      },
    });
    await new SessionsService(prisma, fakeConflictService()).update(
      'org-1',
      'session-1',
      {
        startTime: at(startTime).toISOString(),
        endTime: at(endTime).toISOString(),
      },
    );
    return jest.mocked(prisma.presentationAssignment.update).mock.calls;
  }

  it('moves the talks along', async () => {
    await expect(change('14:00', '15:00')).resolves.toEqual([
      [
        {
          where: { id: 'talk-1' },
          data: { startTime: at('14:30'), endTime: at('14:50') },
        },
      ],
    ]);
  });

  it('leaves the talks alone when the session only gets longer', async () => {
    await expect(change('09:00', '11:00')).resolves.toEqual([]);
  });

  it('refuses times the talks do not fit into', async () => {
    await expect(change('10:00', '10:40')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('SessionsService.publish', () => {
  it('throws NotFoundException when the session is outside the caller organization', async () => {
    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    });
    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.publish('org-1', 'session-x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('sets the session status to PUBLISHED', async () => {
    const update = jest
      .fn()
      .mockResolvedValue({ id: 'session-1', status: 'PUBLISHED' });

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(validSession()),
        create: jest.fn(),
        update,
        findMany: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await service.publish('org-1', 'session-1');

    expect(update).toHaveBeenCalledWith({
      where: { id: 'session-1' },
      data: { status: 'PUBLISHED' },
    });
  });
});

describe('SessionsService.assignSpeakers', () => {
  it('throws NotFoundException when the session is outside the caller organization', async () => {
    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    });
    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.assignSpeakers('org-1', 'session-x', [
        { speakerId: 'speaker-1', role: 'SPEAKER' },
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('skips the speaker-overlap check when preventSpeakerOverlap is disabled', async () => {
    const conflictService = fakeConflictService();

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue({
          ...validSession(),
        }),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'session-1' }),
        findMany: jest.fn(),
      },
      conferenceSetting: {
        findUnique: jest.fn().mockResolvedValue({
          preventSpeakerOverlap: false,
        }),
      },
    });

    const service = new SessionsService(prisma, conflictService);

    await service.assignSpeakers('org-1', 'session-1', [
      { speakerId: 'speaker-1', role: 'SPEAKER' },
    ]);

    expect(conflictService.assertNoSpeakerOverlap).not.toHaveBeenCalled();
  });

  it('runs the speaker-overlap check for every assignment when preventSpeakerOverlap is enabled', async () => {
    const conflictService = fakeConflictService();

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(validSession()),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'session-1' }),
        findMany: jest.fn(),
      },
      conferenceSetting: {
        findUnique: jest.fn().mockResolvedValue({
          preventSpeakerOverlap: true,
        }),
      },
    });

    const service = new SessionsService(prisma, conflictService);

    await service.assignSpeakers('org-1', 'session-1', [
      { speakerId: 'speaker-1', role: 'SPEAKER' },
      { speakerId: 'speaker-2', role: 'CHAIR' },
    ]);

    expect(conflictService.assertNoSpeakerOverlap).toHaveBeenCalledTimes(2);
    expect(conflictService.assertNoSpeakerOverlap).toHaveBeenCalledWith(
      'speaker-1',
      'session-1',
      {
        startTime: new Date(window.startTime),
        endTime: new Date(window.endTime),
      },
    );
  });

  it('replaces existing speaker assignments and denormalizes chair/co-chair onto the session', async () => {
    const deleteMany = jest.fn();
    const createMany = jest.fn();
    const update = jest.fn().mockResolvedValue({ id: 'session-1' });

    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(validSession()),
        create: jest.fn(),
        update,
        findMany: jest.fn(),
      },
      sessionSpeaker: { deleteMany, createMany },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await service.assignSpeakers('org-1', 'session-1', [
      { speakerId: 'speaker-1', role: 'SPEAKER' },
      { speakerId: 'speaker-2', role: 'CHAIR' },
      { speakerId: 'speaker-3', role: 'CO_CHAIR' },
    ]);

    expect(deleteMany).toHaveBeenCalledWith({
      where: { sessionId: 'session-1' },
    });

    expect(createMany).toHaveBeenCalledWith({
      data: [
        { sessionId: 'session-1', speakerId: 'speaker-1', role: 'SPEAKER' },
        { sessionId: 'session-1', speakerId: 'speaker-2', role: 'CHAIR' },
        { sessionId: 'session-1', speakerId: 'speaker-3', role: 'CO_CHAIR' },
      ],
      skipDuplicates: true,
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'session-1' },
      data: { chairId: 'speaker-2', coChairId: 'speaker-3' },
    });
  });
});

describe('SessionsService.findAllPublished', () => {
  it('shows published sessions of public events, without the accounts of speakers', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = fakePrisma({ programSession: { findMany } });

    await new SessionsService(prisma, fakeConflictService()).findAllPublished(
      'conf-1',
    );

    const [[query]] = findMany.mock.calls;
    expect(query.where).toMatchObject({
      conferenceId: 'conf-1',
      status: 'PUBLISHED',
      conference: { status: { notIn: ['DRAFT', 'ARCHIVED'] } },
    });
    expect(query.orderBy).toEqual({ startTime: 'asc' });
    const { speaker } = query.include.speakers.select;
    expect(speaker.select).toMatchObject({ name: true });
    expect(speaker.select).not.toHaveProperty('userId');
    expect(speaker.select).not.toHaveProperty('email');
  });
});

describe('SessionsService.findOneForOrganizer', () => {
  it('throws NotFoundException when the session is outside the caller organization', async () => {
    const prisma = fakePrisma({
      programSession: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.findOneForOrganizer('org-1', 'session-x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the session with its track, speakers, and presentations included', async () => {
    const session = { id: 'session-1', title: 'Opening Keynote' };
    const findFirst = jest.fn().mockResolvedValue(session);

    const prisma = fakePrisma({
      programSession: {
        findFirst,
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    const result = await service.findOneForOrganizer('org-1', 'session-1');

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'session-1', conference: { organizationId: 'org-1' } },
      include: {
        conference: { select: { timezone: true } },
        track: true,
        speakers: { include: { speaker: true } },
        presentations: {
  include: {
    abstract: {
      select: {
        id: true,
        submissionNumber: true,
        title: true,
      },
    },
    speaker: {
      select: {
        designation: true,
        id: true,
        institution: true,
        name: true,
      },
    },
  },
  orderBy: {
    startTime: 'asc',
  },
},
      },
    });

    expect(result).toEqual(session);
  });
});

describe('SessionsService.findAllForOrganizer', () => {
  it('throws NotFoundException when the conference is outside the caller organization', async () => {
    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await expect(
      service.findAllForOrganizer('org-1', 'conf-x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists every session regardless of status', async () => {
    const findMany = jest.fn().mockResolvedValue([]);

    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(validConference()),
        update: jest.fn(),
      },
      programSession: {
        create: jest.fn(),
        update: jest.fn(),
        findFirst: jest.fn(),
        findMany,
      },
    });

    const service = new SessionsService(prisma, fakeConflictService());

    await service.findAllForOrganizer('org-1', 'conf-1');

    expect(findMany).toHaveBeenCalledWith({
      where: { conferenceId: 'conf-1' },
      orderBy: { startTime: 'asc' },
      include: {
        conference: { select: { timezone: true } },
        track: true,
        speakers: { include: { speaker: true } },
        presentations: {
  include: {
    abstract: {
      select: {
        id: true,
        submissionNumber: true,
        title: true,
      },
    },
    speaker: {
      select: {
        designation: true,
        id: true,
        institution: true,
        name: true,
      },
    },
  },
  orderBy: {
    startTime: 'asc',
  },
},
      },
    });
  });
});
