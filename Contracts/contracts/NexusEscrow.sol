// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface INexusReputationSBT {
    function hasSoulboundToken(address owner) external view returns (bool);
    function mint(address to) external returns (uint256 tokenId);
}

contract NexusEscrow {
    enum JobStatus {
        Open,
        InProgress,
        InReview,
        Completed,
        Disputed,
        Resolved,
        Cancelled
    }

    struct Job {
        address client;
        address freelancer;
        address arbiter;
        address referralWallet;
        string title;
        string metadataCid;
        uint256 totalBudget;
        uint256 amountReleased;
        uint64 deadline;
        uint64 disputeOpenedAt;
        uint8 milestoneCount;
        uint8 currentMilestone;
        uint8 disputedMilestone;
        JobStatus status;
        bool exists;
    }

    struct Milestone {
        string title;
        uint256 amount;
        string workCid;
        bool submitted;
        bool approved;
        uint64 submittedAt;
        uint64 approvedAt;
        uint8 revisionCount;
    }

    struct VoteTally {
        uint256 clientVotes;
        uint256 freelancerVotes;
    }

    uint256 public constant MAX_MILESTONES = 4;
    uint256 public constant MAX_ACTIVE_JOBS_PER_FREELANCER = 2;
    uint256 public constant REVIEW_WINDOW = 7 days;
    uint256 public constant DISPUTE_WINDOW = 7 days;
    uint256 public constant REFERRAL_SHARE_BPS = 500;
    uint256 public constant LOW_TIER_FEE_BPS = 100;
    uint256 public constant HIGH_TIER_FEE_BPS = 500;
    uint256 public constant BPS_DENOMINATOR = 10_000;
    uint256 public immutable largeProjectThresholdWei;
    uint256 public immutable sbtThreshold;

    address public owner;
    uint256 public nextJobId;
    uint256 public treasuryBalance;
    INexusReputationSBT public reputationSBT;

    mapping(uint256 => Job) public jobs;
    mapping(uint256 => mapping(uint8 => Milestone)) public milestones;
    mapping(uint256 => VoteTally) public disputeVotes;
    mapping(uint256 => mapping(address => bool)) public hasVotedOnDispute;
    mapping(address => uint256) public reputationPoints;
    mapping(address => uint256) public activeFreelancerJobs;
    mapping(address => uint256) public referralRewards;

    event JobPosted(
        uint256 indexed jobId,
        address indexed client,
        address indexed arbiter,
        string title,
        string metadataCid,
        uint256 totalBudget,
        uint256 deadline
    );
    event JobStarted(uint256 indexed jobId, address indexed freelancer);
    event WorkSubmitted(uint256 indexed jobId);
    event MilestoneApproved(uint256 indexed jobId, uint8 indexed milestoneIndex, uint256 payout);
    event RevisionRequested(uint256 indexed jobId, uint8 indexed milestoneIndex, string reason);
    event DisputeRaised(uint256 indexed jobId, uint8 indexed milestoneIndex, address indexed raisedBy);
    event DisputeVoteCast(uint256 indexed jobId, address indexed voter, bool supportFreelancer);
    event DisputeResolved(uint256 indexed jobId, bool freelancerWon, uint256 amountMoved);
    event JobCompleted(uint256 indexed jobId, address indexed freelancer, uint256 payout);
    event ReferralRewardAccrued(uint256 indexed jobId, address indexed referrer, uint256 rewardAmount);
    event ReferralRewardWithdrawn(address indexed referrer, uint256 amount);
    event TreasuryWithdrawn(address indexed recipient, uint256 amount);
    event ReputationAwarded(address indexed account, uint256 amount, uint256 newTotal);
    event SoulboundBadgeMinted(address indexed freelancer, uint256 newReputationScore);

    error NotOwner();
    error NotClient();
    error NotFreelancer();
    error InvalidState();
    error InvalidMilestones();
    error InvalidAmount();
    error InvalidAddress();
    error Unauthorized();
    error AlreadyVoted();
    error JobMissing();
    error TransferFailed();
    error TooManyActiveJobs();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyClient(uint256 jobId) {
        if (jobs[jobId].client != msg.sender) revert NotClient();
        _;
    }

    modifier onlyAssignedFreelancer(uint256 jobId) {
        if (jobs[jobId].freelancer != msg.sender) revert NotFreelancer();
        _;
    }

    modifier jobExists(uint256 jobId) {
        if (!jobs[jobId].exists) revert JobMissing();
        _;
    }

    constructor(
        address reputationSBTAddress,
        uint256 largeProjectThresholdWei_,
        uint256 sbtThreshold_
    ) {
        owner = msg.sender;
        reputationSBT = INexusReputationSBT(reputationSBTAddress);
        largeProjectThresholdWei = largeProjectThresholdWei_;
        sbtThreshold = sbtThreshold_;
    }

    function postJob(
        string calldata title,
        string calldata metadataCid,
        address arbiter,
        uint64 deadline,
        string[] calldata milestoneTitles,
        uint256[] calldata milestoneAmounts,
        address referralWallet
    ) external payable returns (uint256 jobId) {
        if (arbiter == address(0)) revert InvalidAddress();
        if (deadline <= block.timestamp) revert InvalidState();

        uint256 milestoneCount = milestoneTitles.length;
        if (
            milestoneCount == 0 ||
            milestoneCount > MAX_MILESTONES ||
            milestoneCount != milestoneAmounts.length
        ) {
            revert InvalidMilestones();
        }

        uint256 totalBudget = 0;
        for (uint8 i = 0; i < milestoneCount; i++) {
            if (bytes(milestoneTitles[i]).length == 0 || milestoneAmounts[i] == 0) {
                revert InvalidMilestones();
            }
            totalBudget += milestoneAmounts[i];
        }

        uint256 platformFee = calculatePlatformFee(totalBudget);
        if (msg.value != totalBudget + platformFee) revert InvalidAmount();

        jobId = nextJobId;
        nextJobId += 1;
        treasuryBalance += platformFee;

        Job storage job = jobs[jobId];
        job.client = msg.sender;
        job.arbiter = arbiter;
        job.referralWallet = referralWallet;
        job.title = title;
        job.metadataCid = metadataCid;
        job.totalBudget = totalBudget;
        job.amountReleased = 0;
        job.deadline = deadline;
        job.milestoneCount = uint8(milestoneCount);
        job.currentMilestone = 0;
        job.disputedMilestone = type(uint8).max;
        job.status = JobStatus.Open;
        job.exists = true;

        for (uint8 i = 0; i < milestoneCount; i++) {
            milestones[jobId][i] = Milestone({
                title: milestoneTitles[i],
                amount: milestoneAmounts[i],
                workCid: "",
                submitted: false,
                approved: false,
                submittedAt: 0,
                approvedAt: 0,
                revisionCount: 0
            });
        }

        emit JobPosted(jobId, msg.sender, arbiter, title, metadataCid, totalBudget, deadline);
    }

    function assignFreelancer(uint256 jobId, address freelancer)
        external
        jobExists(jobId)
        onlyClient(jobId)
    {
        if (freelancer == address(0)) revert InvalidAddress();

        Job storage job = jobs[jobId];
        if (job.status != JobStatus.Open) revert InvalidState();
        if (activeFreelancerJobs[freelancer] >= MAX_ACTIVE_JOBS_PER_FREELANCER) {
            revert TooManyActiveJobs();
        }

        job.freelancer = freelancer;
        job.status = JobStatus.InProgress;
        activeFreelancerJobs[freelancer] += 1;

        emit JobStarted(jobId, freelancer);
    }

    function submitWork(uint256 jobId, uint8 milestoneIndex, string calldata workCid)
        external
        jobExists(jobId)
        onlyAssignedFreelancer(jobId)
    {
        Job storage job = jobs[jobId];
        if (
            job.status != JobStatus.InProgress &&
            job.status != JobStatus.InReview
        ) revert InvalidState();
        if (milestoneIndex != job.currentMilestone || milestoneIndex >= job.milestoneCount) {
            revert InvalidState();
        }

        Milestone storage milestone = milestones[jobId][milestoneIndex];
        if (milestone.approved) revert InvalidState();

        milestone.workCid = workCid;
        milestone.submitted = true;
        milestone.submittedAt = uint64(block.timestamp);
        job.status = JobStatus.InReview;

        emit WorkSubmitted(jobId);
    }

    function requestRevision(uint256 jobId, uint8 milestoneIndex, string calldata reason)
        external
        jobExists(jobId)
        onlyClient(jobId)
    {
        Job storage job = jobs[jobId];
        if (job.status != JobStatus.InReview) revert InvalidState();
        if (milestoneIndex != job.currentMilestone || milestoneIndex >= job.milestoneCount) {
            revert InvalidState();
        }

        Milestone storage milestone = milestones[jobId][milestoneIndex];
        if (!milestone.submitted || milestone.approved) revert InvalidState();

        milestone.submitted = false;
        milestone.submittedAt = 0;
        milestone.revisionCount += 1;
        job.status = JobStatus.InProgress;

        emit RevisionRequested(jobId, milestoneIndex, reason);
    }

    function approveMilestone(uint256 jobId, uint8 milestoneIndex)
        external
        jobExists(jobId)
        onlyClient(jobId)
    {
        _approveMilestone(jobId, milestoneIndex);
    }

    function autoApproveMilestone(uint256 jobId, uint8 milestoneIndex)
        external
        jobExists(jobId)
    {
        Job storage job = jobs[jobId];
        if (job.status != JobStatus.InReview) revert InvalidState();
        if (milestoneIndex != job.currentMilestone) revert InvalidState();

        Milestone storage milestone = milestones[jobId][milestoneIndex];
        if (!milestone.submitted || milestone.approved) revert InvalidState();
        if (block.timestamp < milestone.submittedAt + REVIEW_WINDOW) revert InvalidState();

        _approveMilestone(jobId, milestoneIndex);
    }

    function raiseDispute(uint256 jobId, uint8 milestoneIndex)
        external
        jobExists(jobId)
    {
        Job storage job = jobs[jobId];
        if (msg.sender != job.client && msg.sender != job.freelancer) revert Unauthorized();
        if (job.status != JobStatus.InReview) revert InvalidState();
        if (milestoneIndex != job.currentMilestone || milestoneIndex >= job.milestoneCount) {
            revert InvalidState();
        }

        Milestone storage milestone = milestones[jobId][milestoneIndex];
        if (!milestone.submitted || milestone.approved) revert InvalidState();

        job.status = JobStatus.Disputed;
        job.disputedMilestone = milestoneIndex;
        job.disputeOpenedAt = uint64(block.timestamp);

        emit DisputeRaised(jobId, milestoneIndex, msg.sender);
    }

    function voteOnDispute(uint256 jobId, bool supportFreelancer)
        external
        jobExists(jobId)
    {
        Job storage job = jobs[jobId];
        if (job.status != JobStatus.Disputed) revert InvalidState();
        if (msg.sender == job.client || msg.sender == job.freelancer) revert Unauthorized();
        if (hasVotedOnDispute[jobId][msg.sender]) revert AlreadyVoted();

        hasVotedOnDispute[jobId][msg.sender] = true;

        if (supportFreelancer) {
            disputeVotes[jobId].freelancerVotes += 1;
        } else {
            disputeVotes[jobId].clientVotes += 1;
        }

        _awardReputation(msg.sender, 10);
        emit DisputeVoteCast(jobId, msg.sender, supportFreelancer);
    }

    function resolveDispute(uint256 jobId) external jobExists(jobId) {
        Job storage job = jobs[jobId];
        if (job.status != JobStatus.Disputed) revert InvalidState();
        if (block.timestamp < job.disputeOpenedAt + DISPUTE_WINDOW) revert InvalidState();

        uint8 milestoneIndex = job.disputedMilestone;
        Milestone storage milestone = milestones[jobId][milestoneIndex];
        bool freelancerWon =
            disputeVotes[jobId].freelancerVotes >= disputeVotes[jobId].clientVotes;

        if (freelancerWon) {
            _releasePayment(jobId, milestoneIndex, milestone.amount);
        } else {
            milestone.submitted = false;
            milestone.submittedAt = 0;
            job.status = JobStatus.Resolved;

            (bool refunded, ) = payable(job.client).call{value: milestone.amount}("");
            if (!refunded) revert TransferFailed();
        }

        emit DisputeResolved(jobId, freelancerWon, milestone.amount);
    }

    function withdrawReferralRewards() external {
        uint256 amount = referralRewards[msg.sender];
        if (amount == 0) revert InvalidAmount();

        referralRewards[msg.sender] = 0;
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        if (!success) revert TransferFailed();

        emit ReferralRewardWithdrawn(msg.sender, amount);
    }

    function withdrawTreasury(address payable recipient, uint256 amount) external onlyOwner {
        if (recipient == address(0)) revert InvalidAddress();
        if (amount == 0 || amount > treasuryBalance) revert InvalidAmount();

        treasuryBalance -= amount;
        (bool success, ) = recipient.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit TreasuryWithdrawn(recipient, amount);
    }

    function calculatePlatformFee(uint256 totalBudget) public view returns (uint256) {
        uint256 feeBps = totalBudget <= largeProjectThresholdWei
            ? LOW_TIER_FEE_BPS
            : HIGH_TIER_FEE_BPS;
        return (totalBudget * feeBps) / BPS_DENOMINATOR;
    }

    function getMilestone(uint256 jobId, uint8 milestoneIndex)
        external
        view
        returns (Milestone memory)
    {
        return milestones[jobId][milestoneIndex];
    }

    function _approveMilestone(uint256 jobId, uint8 milestoneIndex) private {
        Job storage job = jobs[jobId];
        if (job.status != JobStatus.InReview) revert InvalidState();
        if (milestoneIndex != job.currentMilestone || milestoneIndex >= job.milestoneCount) {
            revert InvalidState();
        }

        Milestone storage milestone = milestones[jobId][milestoneIndex];
        if (!milestone.submitted || milestone.approved) revert InvalidState();

        milestone.approved = true;
        milestone.approvedAt = uint64(block.timestamp);

        _releasePayment(jobId, milestoneIndex, milestone.amount);
        emit MilestoneApproved(jobId, milestoneIndex, milestone.amount);
    }

    function _releasePayment(uint256 jobId, uint8 milestoneIndex, uint256 payout) private {
        Job storage job = jobs[jobId];
        job.amountReleased += payout;
        job.currentMilestone += 1;

        (bool success, ) = payable(job.freelancer).call{value: payout}("");
        if (!success) revert TransferFailed();

        if (job.currentMilestone >= job.milestoneCount) {
            job.status = JobStatus.Completed;

            if (activeFreelancerJobs[job.freelancer] > 0) {
                activeFreelancerJobs[job.freelancer] -= 1;
            }

            _awardReputation(job.freelancer, _jobReputation(job.totalBudget) + 25);
            _awardReputation(job.client, 15);
            _accrueReferralReward(jobId);

            emit JobCompleted(jobId, job.freelancer, job.amountReleased);
        } else {
            job.status = JobStatus.InProgress;
        }

        if (job.status == JobStatus.Completed && address(reputationSBT) != address(0)) {
            if (
                reputationPoints[job.freelancer] >= sbtThreshold &&
                !reputationSBT.hasSoulboundToken(job.freelancer)
            ) {
                reputationSBT.mint(job.freelancer);
                emit SoulboundBadgeMinted(job.freelancer, reputationPoints[job.freelancer]);
            }
        }
    }

    function _jobReputation(uint256 budget) private pure returns (uint256) {
        uint256 reputationFromBudget = budget / 1e15;
        return reputationFromBudget == 0 ? 25 : reputationFromBudget;
    }

    function _awardReputation(address account, uint256 amount) private {
        reputationPoints[account] += amount;
        emit ReputationAwarded(account, amount, reputationPoints[account]);
    }

    function _accrueReferralReward(uint256 jobId) private {
        Job storage job = jobs[jobId];
        address referrer = job.referralWallet;

        if (referrer == address(0) || referrer == job.freelancer || referrer == job.client) {
            return;
        }

        uint256 rewardAmount =
            calculatePlatformFee(job.totalBudget) * REFERRAL_SHARE_BPS / BPS_DENOMINATOR;

        if (rewardAmount == 0 || rewardAmount > treasuryBalance) {
            return;
        }

        treasuryBalance -= rewardAmount;
        referralRewards[referrer] += rewardAmount;

        emit ReferralRewardAccrued(jobId, referrer, rewardAmount);
    }
}
