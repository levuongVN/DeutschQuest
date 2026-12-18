using DeutschQuest.Domain.Entities;

namespace DeutschQuest.Application.Exceptions;

public sealed class UnauthorizedPrincipalException(string message) : Exception(message);

public sealed class ForbiddenPrincipalException(string message) : Exception(message);

public sealed class StaleEpochException(
    string message,
    int clientEpoch,
    int minAcceptedEpoch,
    int currentEpoch) : Exception(message)
{
    public int ClientEpoch { get; } = clientEpoch;
    public int MinAcceptedEpoch { get; } = minAcceptedEpoch;
    public int CurrentEpoch { get; } = currentEpoch;
}

public sealed class SyncConflictException(string message, SyncConflictDetail? detail = null) : Exception(message)
{
    public SyncConflictDetail? Detail { get; } = detail;
}

public sealed class InvalidBackupException(string message, List<string>? errors = null) : Exception(message)
{
    public List<string> Errors { get; } = errors ?? [message];
}
